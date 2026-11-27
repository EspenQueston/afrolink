export function canonicalizeConsentText(consentText: string, policyVersion?: string): string {
  const normalizedBody = consentText.replace(/\r\n?/g, '\n').trim();
  if (normalizedBody.length === 0) {
    throw new Error('Consent text must not be empty.');
  }

  if (policyVersion !== undefined) {
    const normalizedVersion = policyVersion.trim();
    if (normalizedVersion.length === 0) {
      throw new Error('Consent policyVersion must not be empty when provided.');
    }
    return `${normalizedVersion}\n${normalizedBody}`;
  }

  return normalizedBody;
}

/**
 * Computes a lowercase hex SHA-256 hash over canonicalized consent text (and optional policy version)
 * using the Web Crypto API so it works identically in browsers, Edge, React Native, and Node 20+.
 */
export async function computeConsentTextHash(
  consentText: string,
  policyVersion?: string
): Promise<string> {
  const canonical = canonicalizeConsentText(consentText, policyVersion);
  const bytes = new TextEncoder().encode(canonical);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
