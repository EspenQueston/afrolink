import { describe, expect, it } from 'vitest';
import {
  classifyNotificationPriority,
  computeOptimalSendHour,
  evaluateNotificationDelivery,
  evaluatePartnerMonetizationAlerts,
  resolveCountryUtcOffsetHours
} from './smart-notifications';

describe('smart-notifications (P0/P1/P2 + Africa<->China Quiet Hours + Fatigue Cap)', () => {
  it('delivers P0 notifications 24/7 even at 03:00 local time', () => {
    // 03:00 UTC => 03:00 in Dakar (SN, UTC+0)
    const threeAmUtc = Date.UTC(2026, 11, 25, 3, 0, 0);
    const d = evaluateNotificationDelivery({
      notificationType: 'partner_lead_expiring_topup',
      countryCode: 'SN',
      nowMs: threeAmUtc,
      recentP2Count24h: 10
    });
    expect(d.priority).toBe('P0');
    expect(d.action).toBe('deliver_now');
    expect(d.shouldSendPush).toBe(true);
  });

  it('defers P1/P2 notifications during local Quiet Hours (21:00-08:00) respecting country timezone', () => {
    // 02:00 UTC => 02:00 in Abidjan (CI, UTC+0, Quiet Hours) vs 10:00 in Guangzhou (CN, UTC+8, Active)
    const twoAmUtc = Date.UTC(2026, 11, 25, 2, 0, 0);
    const ci = evaluateNotificationDelivery({
      notificationType: 'partner_kyb_decided',
      countryCode: 'CI',
      nowMs: twoAmUtc
    });
    const cn = evaluateNotificationDelivery({
      notificationType: 'partner_kyb_decided',
      countryCode: 'CN',
      nowMs: twoAmUtc
    });
    expect(ci.action).toBe('defer_quiet_hours');
    expect(ci.shouldSendPush).toBe(false);
    expect(ci.deliverAfterIso).toBe('2026-12-25T08:00:00.000Z');
    expect(cn.action).toBe('deliver_now');
    expect(cn.shouldSendPush).toBe(true);
    expect(resolveCountryUtcOffsetHours('CN')).toBe(8);
    expect(resolveCountryUtcOffsetHours('CI')).toBe(0);
  });

  it('suppresses P2 notifications once the daily Fatigue Cap (2/24h) is reached', () => {
    const noonUtc = Date.UTC(2026, 11, 25, 12, 0, 0);
    expect(classifyNotificationPriority('platform_update')).toBe('P2');
    const suppressed = evaluateNotificationDelivery({
      notificationType: 'platform_update',
      countryCode: 'FR',
      nowMs: noonUtc,
      recentP2Count24h: 2
    });
    expect(suppressed.action).toBe('suppress_fatigue_cap');
    expect(suppressed.shouldSendPush).toBe(false);
  });

  it('schedules deferred P1 notifications at the user personal STO optimal hour', () => {
    const twoAmUtc = Date.UTC(2026, 11, 25, 2, 0, 0);
    // User is typically active around 14:00 Dakar time
    const stoHour = computeOptimalSendHour([14, 14, 15, 14, 2], 10);
    expect(stoHour).toBe(14);
    const d = evaluateNotificationDelivery({
      notificationType: 'partner_kyb_decided',
      countryCode: 'SN',
      nowMs: twoAmUtc,
      activeLocalHours: [14, 14, 15, 14]
    });
    expect(d.action).toBe('defer_quiet_hours');
    expect(d.optimalSendHour).toBe(14);
    expect(d.deliverAfterIso).toBe('2026-12-25T14:00:00.000Z');
  });

  it('triggers low-credit (<=1) and D-5 / D-1 plan renewal monetization alerts', () => {
    const nowMs = Date.UTC(2026, 11, 25, 10, 0, 0);
    const alerts = evaluatePartnerMonetizationAlerts({
      walletBalance: 1,
      planCode: 'verified',
      planExpiresAtIso: new Date(nowMs + 3 * 24 * 3600 * 1000).toISOString(),
      nowMs
    });
    expect(alerts.map((a) => `${a.type}:${a.milestone}`)).toEqual([
      'partner_credits_low:low_1',
      'partner_subscription_expiring:expiring_5d'
    ]);
  });
});
