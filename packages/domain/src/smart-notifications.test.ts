import { describe, expect, it } from 'vitest';
import {
  classifyNotificationPriority,
  evaluateNotificationDelivery,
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
});
