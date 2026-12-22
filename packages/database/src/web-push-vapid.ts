import crypto from 'node:crypto';

export interface WebPushSubscriptionTarget {
  endpoint: string;
  p256dh?: string | null;
  auth?: string | null;
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

/**
 * Signs an RFC 8292 VAPID JWT using ES256 (P-256) via Node's native `node:crypto`.
 * Requires `VAPID_PUBLIC_KEY` (or `NEXT_PUBLIC_VAPID_PUBLIC_KEY`) and `VAPID_PRIVATE_KEY`
 * (PKCS#8 PEM or raw base64url 32-byte private key). Returns null when keys are absent.
 */
function buildVapidAuthHeader(endpoint: string): { authorization: string; cryptoKey: string } | null {
  const publicKey = (process.env.VAPID_PUBLIC_KEY ?? process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '').trim();
  const privateKeyRaw = (process.env.VAPID_PRIVATE_KEY ?? '').trim();
  const subject = (process.env.VAPID_SUBJECT ?? 'mailto:contact@afrolink.app').trim();

  if (!publicKey || !privateKeyRaw) return null;

  try {
    const url = new URL(endpoint);
    if (url.protocol !== 'https:') return null;
    const audience = `${url.protocol}//${url.host}`;
    const exp = Math.floor(Date.now() / 1000) + 12 * 3600;

    const header = base64UrlEncode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
    const claims = base64UrlEncode(JSON.stringify({ aud: audience, exp, sub: subject }));
    const unsigned = `${header}.${claims}`;

    let keyObject: crypto.KeyObject;
    if (privateKeyRaw.includes('BEGIN PRIVATE KEY') || privateKeyRaw.includes('BEGIN EC PRIVATE KEY')) {
      keyObject = crypto.createPrivateKey(privateKeyRaw);
    } else {
      // Build JWK from raw base64url VAPID public (65-byte uncompressed) + private (32-byte) keys
      const pubBytes = Buffer.from(publicKey.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
      if (pubBytes.length !== 65 || pubBytes[0] !== 0x04) return null;
      const x = base64UrlEncode(pubBytes.subarray(1, 33));
      const y = base64UrlEncode(pubBytes.subarray(33, 65));
      keyObject = crypto.createPrivateKey({
        key: { kty: 'EC', crv: 'P-256', x, y, d: privateKeyRaw },
        format: 'jwk'
      });
    }

    const sig = crypto.sign('sha256', Buffer.from(unsigned, 'utf8'), {
      key: keyObject,
      dsaEncoding: 'ieee-p1363'
    });

    const jwt = `${unsigned}.${base64UrlEncode(sig)}`;
    return {
      authorization: `vapid t=${jwt}, k=${publicKey}`,
      cryptoKey: `p256ecdsa=${publicKey}`
    };
  } catch {
    return null;
  }
}

/**
 * Non-blocking VAPID Web Push dispatcher.
 * Sends a standards-compliant push wake-up signal to browser push endpoints when VAPID keys
 * are configured in the environment. Fails silently if unconfigured or offline so in-app
 * notifications remain unaffected.
 */
export function dispatchWebPushNotifications(
  subscriptions: WebPushSubscriptionTarget[],
  _payload: { title: string; body: string; url?: string }
): void {
  if (typeof fetch !== 'function' || subscriptions.length === 0) return;

  for (const sub of subscriptions) {
    if (!sub.endpoint.startsWith('https://')) continue;
    const headers = buildVapidAuthHeader(sub.endpoint);
    if (!headers) continue;

    void fetch(sub.endpoint, {
      method: 'POST',
      headers: {
        TTL: '86400',
        Urgency: 'normal',
        Authorization: headers.authorization,
        'Crypto-Key': headers.cryptoKey
      },
      signal: AbortSignal.timeout(3000)
    }).catch(() => {
      // Non-blocking: in-app notification row is already persisted
    });
  }
}
