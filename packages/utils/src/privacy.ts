/**
 * Masque un numéro de téléphone ou identifiant WeChat tant qu'un partenaire
 * n'a pas accepté l'affectation de la demande qualifiée.
 */
export function maskContactValue(value: string): string {
  const clean = value.trim();
  if (clean.includes('@')) {
    const [local = '', domain = ''] = clean.split('@');
    const head = local.slice(0, 2);
    return `${head}***@${domain}`;
  }
  if (clean.length <= 5) {
    return '***';
  }
  return `${clean.slice(0, 4)}****${clean.slice(-2)}`;
}

/**
 * Tronque une adresse IPv4 (/24) ou IPv6 (/48) avant stockage dans audit_logs (minimisation PIPL).
 */
export function truncateIpAddress(ip: string | null | undefined): string | null {
  if (!ip) return null;
  const trimmed = ip.trim();
  if (trimmed.includes('.')) {
    const parts = trimmed.split('.');
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.${parts[2]}.0`;
    }
  }
  if (trimmed.includes(':')) {
    const segments = trimmed.split(':').slice(0, 3);
    return `${segments.join(':')}::`;
  }
  return null;
}

const SENSITIVE_FIELD_PATTERNS = [
  /password/i,
  /secret/i,
  /token/i,
  /registration_no/i,
  /document/i,
  /phone/i,
  /whatsapp/i,
  /wechat/i,
  /email/i
];

/**
 * Filtre les clés sensibles avant écriture dans les journaux structurés ou audit_logs.
 */
export function redactSensitiveRecord(
  input: Record<string, unknown>
): Record<string, unknown> {
  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (SENSITIVE_FIELD_PATTERNS.some((pattern) => pattern.test(key))) {
      output[key] = '[REDACTED]';
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      output[key] = redactSensitiveRecord(value as Record<string, unknown>);
    } else {
      output[key] = value;
    }
  }
  return output;
}
