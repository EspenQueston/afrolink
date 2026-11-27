export interface OpeningHourEntry {
  dayOfWeek: number; // 0 = Sunday .. 6 = Saturday
  opensAt: string | null; // "HH:MM"
  closesAt: string | null; // "HH:MM"
  isClosed: boolean;
  exceptionNote?: string | null;
}

function parseMinutes(hhmm: string | null): number | null {
  if (!hhmm) return null;
  const parts = hhmm.split(':');
  const h = Number.parseInt(parts[0] ?? '', 10);
  const m = Number.parseInt(parts[1] ?? '', 10);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

/**
 * Évalue si un établissement à Guangzhou/Foshan est actuellement ouvert sur le fuseau Asia/Shanghai (UTC+8).
 */
export function isListingOpenNow(
  hours: readonly OpeningHourEntry[],
  now: Date = new Date()
): boolean {
  if (hours.length === 0) return false;
  // Convert UTC timestamp to Asia/Shanghai (UTC+8, no DST)
  const shanghaiMs = now.getTime() + 8 * 60 * 60 * 1000;
  const shanghaiDate = new Date(shanghaiMs);
  const dayOfWeek = shanghaiDate.getUTCDay();
  const currentMinutes = shanghaiDate.getUTCHours() * 60 + shanghaiDate.getUTCMinutes();

  const todayRule = hours.find((h) => h.dayOfWeek === dayOfWeek);
  if (!todayRule || todayRule.isClosed) return false;

  const openMin = parseMinutes(todayRule.opensAt);
  const closeMin = parseMinutes(todayRule.closesAt);
  if (openMin === null || closeMin === null) return false;

  if (openMin === 0 && closeMin >= 23 * 60 + 59) {
    return true;
  }
  if (closeMin >= openMin) {
    return currentMinutes >= openMin && currentMinutes <= closeMin;
  }
  return currentMinutes >= openMin || currentMinutes <= closeMin;
}
