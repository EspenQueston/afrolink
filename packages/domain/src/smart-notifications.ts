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
 * Evaluates whether a notification should fire a real-time push now,
 * be deferred until 08:00 local time, or suppressed under the daily P2 fatigue cap.
 */
export function evaluateNotificationDelivery(params: {
  notificationType: string;
  countryCode?: string | null;
  nowMs?: number;
  recentP2Count24h?: number;
}): NotificationDeliveryDecision {
  const priority = classifyNotificationPriority(params.notificationType);
  const nowMs = params.nowMs ?? Date.now();
  const utcOffsetHours = resolveCountryUtcOffsetHours(params.countryCode);
  const localMs = nowMs + utcOffsetHours * 3600 * 1000;
  const localDate = new Date(localMs);
  const localHour = localDate.getUTCHours();

  // P0 always delivers immediately 24/7 (security, live chat, hot B2B leads, expiring lead Top-Up nudge)
  if (priority === 'P0') {
    return {
      priority,
      action: 'deliver_now',
      shouldSendPush: true,
      deliverAfterIso: null,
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
      localHour,
      utcOffsetHours
    };
  }

  // P1 & P2 respect Quiet Hours (21:00–08:00 local time)
  if (isWithinQuietHours(localHour)) {
    const nextWakeLocal = new Date(localMs);
    if (localHour >= QUIET_HOURS_START) {
      nextWakeLocal.setUTCDate(nextWakeLocal.getUTCDate() + 1);
    }
    nextWakeLocal.setUTCHours(QUIET_HOURS_END, 0, 0, 0);
    const deliverAfterUtcMs = nextWakeLocal.getTime() - utcOffsetHours * 3600 * 1000;
    return {
      priority,
      action: 'defer_quiet_hours',
      shouldSendPush: false,
      deliverAfterIso: new Date(deliverAfterUtcMs).toISOString(),
      localHour,
      utcOffsetHours
    };
  }

  return {
    priority,
    action: 'deliver_now',
    shouldSendPush: true,
    deliverAfterIso: null,
    localHour,
    utcOffsetHours
  };
}
