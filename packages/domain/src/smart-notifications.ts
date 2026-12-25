/**
 * Smart Notification Delivery Algorithm (P0 / P1 / P2 + Country Quiet Hours + Fatigue Cap).
 *
 * Benchmarks: Meituan Smart Push, Duolingo Notification Ranking, LinkedIn Priority Tiers.
 * - P0 (Instant 24/7): Security alerts, encrypted chat messages, B2B leads, expiring lead Top-Up nudges, bookings.
 * - P1 (Local active hours 08:00–21:00): KYB decisions, billing approvals, new reviews.
 * - P2 (Daily Fatigue Cap <= 2 / 24h + Quiet Hours): Platform updates, budget/expiry digests.
 */

export type NotificationPriority = 'P0' | 'P1' | 'P2';

export type NotificationDeliveryAction =
  | 'deliver_now'
  | 'defer_quiet_hours'
  | 'suppress_fatigue_cap';

export interface NotificationDeliveryDecision {
  priority: NotificationPriority;
  action: NotificationDeliveryAction;
  shouldSendPush: boolean;
  deliverAfterIso: string | null;
  optimalSendHour: number;
  localHour: number;
  utcOffsetHours: number;
}

const P0_TYPES = new Set<string>([
  'security_new_device',
  'security_sessions_revoked',
  'admin_device_unlock_request',
  'chat_message',
  'partner_lead_assigned',
  'partner_lead_expiring_topup',
  'booking_received',
  'partner_booking_received'
]);

const P1_TYPES = new Set<string>([
  'kyb_decided',
  'partner_kyb_decided',
  'partner_plan_activated',
  'partner_plan_payment_submitted',
  'partner_topup_approved',
  'partner_topup_rejected',
  'partner_credits_low',
  'partner_subscription_expiring',
  'partner_new_review',
  'review_partner_replied',
  'booking_status_updated',
  'quote_received'
]);

/** Representative UTC offsets for key AfroLink user & partner countries (Africa <-> China). */
const COUNTRY_UTC_OFFSETS: Record<string, number> = {
  CN: 8,
  HK: 8,
  MO: 8,
  TW: 8,
  // West Africa (UTC+0)
  SN: 0,
  CI: 0,
  GH: 0,
  ML: 0,
  BF: 0,
  TG: 0,
  GN: 0,
  GM: 0,
  MR: 0,
  LR: 0,
  SL: 0,
  GW: 0,
  // Central & North-West Africa + Western Europe (UTC+1)
  CM: 1,
  CD: 1,
  CG: 1,
  GA: 1,
  GQ: 1,
  CF: 1,
  TD: 1,
  BJ: 1,
  NE: 1,
  NG: 1,
  AO: 1,
  DZ: 1,
  MA: 1,
  TN: 1,
  FR: 1,
  BE: 1,
  CH: 1,
  // Southern & Central-East Africa (UTC+2)
  ZA: 2,
  EG: 2,
  RW: 2,
  BI: 2,
  ZM: 2,
  ZW: 2,
  MW: 2,
  MZ: 2,
  BW: 2,
  NA: 2,
  SD: 2,
  LY: 2,
  // East Africa & Indian Ocean (UTC+3)
  KE: 3,
  TZ: 3,
  UG: 3,
  ET: 3,
  DJ: 3,
  SO: 3,
  KM: 3,
  MG: 3
};

export const QUIET_HOURS_START = 21; // 21:00 local time
export const QUIET_HOURS_END = 8; // 08:00 local time
export const DAILY_P2_FATIGUE_CAP = 2;

export function classifyNotificationPriority(notificationType: string): NotificationPriority {
  if (P0_TYPES.has(notificationType)) return 'P0';
  if (P1_TYPES.has(notificationType)) return 'P1';
  return 'P2';
}

export function resolveCountryUtcOffsetHours(countryCode: string | null | undefined): number {
  if (!countryCode) return 1; // Safe default (WAT/CET)
  const key = countryCode.trim().toUpperCase();
  return COUNTRY_UTC_OFFSETS[key] ?? 1;
}

export function isWithinQuietHours(localHour: number): boolean {
  return localHour >= QUIET_HOURS_START || localHour < QUIET_HOURS_END;
}

/**
 * Send-Time Optimization (STO — Duolingo/Meituan pattern):
 * Computes the recipient's personal optimal active hour (08:00–20:00 local time)
 * from their historical activity timestamps so deferred notifications arrive when they actually open the app.
 */
export function computeOptimalSendHour(
  activeLocalHours: readonly number[] | undefined,
  fallbackHour = 10
): number {
  if (!activeLocalHours || activeLocalHours.length < 2) {
    return fallbackHour;
  }
  const counts = new Map<number, number>();
  for (const h of activeLocalHours) {
    const hour = Math.floor(h) % 24;
    if (hour >= QUIET_HOURS_END && hour < QUIET_HOURS_START) {
      counts.set(hour, (counts.get(hour) ?? 0) + 1);
    }
  }
  if (counts.size === 0) return fallbackHour;
  let bestHour = fallbackHour;
  let bestCount = -1;
  for (const [hour, count] of counts.entries()) {
    if (count > bestCount || (count === bestCount && hour < bestHour)) {
      bestHour = hour;
      bestCount = count;
    }
  }
  return bestHour;
}

export interface PartnerMonetizationAlert {
  type: 'partner_credits_low' | 'partner_subscription_expiring';
  milestone: 'low_1' | 'zero' | 'expiring_5d' | 'expiring_1d';
  recommendedPackCredits?: 5;
  recommendedPackUsd?: 5;
  daysRemaining?: number;
}

/**
 * Evaluates proactive partner retention & monetization alerts:
 * - Low credit balance (<= 1 credit) -> 1-click Top-Up suggestion ($5 for 5 credits)
 * - Paid plan renewal milestones at D-5 and D-1 before expiry
 */
export function evaluatePartnerMonetizationAlerts(params: {
  walletBalance: number;
  planCode: string;
  planExpiresAtIso: string | null;
  nowMs?: number;
}): PartnerMonetizationAlert[] {
  const alerts: PartnerMonetizationAlert[] = [];
  const nowMs = params.nowMs ?? Date.now();

  if (params.walletBalance <= 1) {
    alerts.push({
      type: 'partner_credits_low',
      milestone: params.walletBalance <= 0 ? 'zero' : 'low_1',
      recommendedPackCredits: 5,
      recommendedPackUsd: 5
    });
  }

  if (params.planCode !== 'starter' && params.planExpiresAtIso) {
    const expMs = Date.parse(params.planExpiresAtIso);
    if (Number.isFinite(expMs) && expMs > nowMs) {
      const daysRemaining = Math.ceil((expMs - nowMs) / (24 * 3600 * 1000));
      if (daysRemaining <= 1) {
        alerts.push({
          type: 'partner_subscription_expiring',
          milestone: 'expiring_1d',
          daysRemaining
        });
      } else if (daysRemaining <= 5) {
        alerts.push({
          type: 'partner_subscription_expiring',
          milestone: 'expiring_5d',
          daysRemaining
        });
      }
    }
  }

  return alerts;
}

/**
 * Evaluates whether a notification should fire a real-time push now,
 * be deferred until the recipient's personal STO optimal hour (or 08:00),
 * or suppressed under the daily P2 fatigue cap.
 */
export function evaluateNotificationDelivery(params: {
  notificationType: string;
  countryCode?: string | null;
  nowMs?: number;
  recentP2Count24h?: number;
  activeLocalHours?: readonly number[];
}): NotificationDeliveryDecision {
  const priority = classifyNotificationPriority(params.notificationType);
  const nowMs = params.nowMs ?? Date.now();
  const utcOffsetHours = resolveCountryUtcOffsetHours(params.countryCode);
  const localMs = nowMs + utcOffsetHours * 3600 * 1000;
  const localDate = new Date(localMs);
  const localHour = localDate.getUTCHours();
  const optimalSendHour = computeOptimalSendHour(params.activeLocalHours, QUIET_HOURS_END);

  // P0 always delivers immediately 24/7 (security, live chat, hot B2B leads, expiring lead Top-Up nudge)
  if (priority === 'P0') {
    return {
      priority,
      action: 'deliver_now',
      shouldSendPush: true,
      deliverAfterIso: null,
      optimalSendHour,
      localHour,
      utcOffsetHours
    };
  }

  // P2 daily fatigue cap (max 2 marketing/update pushes per 24h)
  if (priority === 'P2' && (params.recentP2Count24h ?? 0) >= DAILY_P2_FATIGUE_CAP) {
    return {
      priority,
      action: 'suppress_fatigue_cap',
      shouldSendPush: false,
      deliverAfterIso: null,
      optimalSendHour,
      localHour,
      utcOffsetHours
    };
  }

  // P1 & P2 respect Quiet Hours (21:00–08:00 local time) and schedule at the user's personal STO hour
  if (isWithinQuietHours(localHour)) {
    const nextWakeLocal = new Date(localMs);
    if (localHour >= QUIET_HOURS_START) {
      nextWakeLocal.setUTCDate(nextWakeLocal.getUTCDate() + 1);
    }
    nextWakeLocal.setUTCHours(optimalSendHour, 0, 0, 0);
    const deliverAfterUtcMs = nextWakeLocal.getTime() - utcOffsetHours * 3600 * 1000;
    return {
      priority,
      action: 'defer_quiet_hours',
      shouldSendPush: false,
      deliverAfterIso: new Date(deliverAfterUtcMs).toISOString(),
      optimalSendHour,
      localHour,
      utcOffsetHours
    };
  }

  return {
    priority,
    action: 'deliver_now',
    shouldSendPush: true,
    deliverAfterIso: null,
    optimalSendHour,
    localHour,
    utcOffsetHours
  };
}
