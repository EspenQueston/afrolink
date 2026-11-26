/**
 * Génère un identifiant de suivi AfroLink lisible à insérer dans les messages
 * préremplis WhatsApp / WeChat / e-mail (ex: AFL-2026-9K4P2).
 */
export function generateTrackingReference(prefix = 'AFL', now = new Date()): string {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(bytes);
  let suffix = '';
  for (const byte of bytes) {
    suffix += alphabet[byte % alphabet.length];
  }
  return `${prefix}-${now.getUTCFullYear()}-${suffix}`;
}

/**
 * Normalise et valide une clé d'idempotence transmise par un client sur une mutation critique.
 */
export function normalizeIdempotencyKey(rawKey: string | null | undefined): string {
  const trimmed = rawKey?.trim() ?? '';
  if (trimmed.length < 12 || trimmed.length > 128 || !/^[a-zA-Z0-9._:-]+$/.test(trimmed)) {
    throw new Error(
      'Invalid Idempotency-Key header: expected 12-128 URL-safe characters ([a-zA-Z0-9._:-]).'
    );
  }
  return trimmed;
}

/**
 * Construit un lien externe WhatsApp avec identifiant de suivi AfroLink injecté.
 */
export function buildTrackedWhatsAppUrl(phoneE164: string, trackingRef: string, introText: string): string {
  const digits = phoneE164.replace(/[^\d]/g, '');
  const message = `${introText} [Ref: ${trackingRef}]`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
