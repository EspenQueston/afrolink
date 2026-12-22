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

function base64UrlDecode(input: string): Buffer {
  const pad = '='.repeat((4 - (input.length % 4)) % 4);
  return Buffer.from((input + pad).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
}

function hkdfExpand(prk: Buffer, info: Buffer, length: number): Buffer {
  const hmac = crypto.createHmac('sha256', prk);
  hmac.update(Buffer.concat([info, Buffer.from([1])]));
  return hmac.digest().subarray(0, length);
}

/**
 * Encrypts a JSON push payload using RFC 8291 (`aes128gcm`) with ECDH P-256 + HKDF-SHA256.
 * Zero external dependencies — uses pure Node `node:crypto`.
 */
function encryptRfc8291Payload(
  plaintext: string,
  clientPublicKeyB64: string,
  authSecretB64: string
): Buffer | null {
  try {
    const uaPublic = base64UrlDecode(clientPublicKeyB64);
    const authSecret = base64UrlDecode(authSecretB64);
    if (uaPublic.length !== 65 || authSecret.length !== 16) return null;

    const ecdh = crypto.createECDH('prime256v1');
    ecdh.generateKeys();
    const asPublic = ecdh.getPublicKey(); // 65 bytes uncompressed
    const sharedSecret = ecdh.computeSecret(uaPublic);

    // 1. IKM = HKDF(salt=auth_secret, ikm=ecdh_secret, info="WebPush: info\0" || ua_public || as_public, L=32)
    const prkKey = crypto.createHmac('sha256', authSecret).update(sharedSecret).digest();
    const keyInfo = Buffer.concat([
      Buffer.from('WebPush: info\0', 'utf8'),
      uaPublic,
      asPublic
    ]);
    const ikm = hkdfExpand(prkKey, keyInfo, 32);

    // 2. Content encryption key (16 bytes) & nonce (12 bytes)
    const salt = crypto.randomBytes(16);
    const prk = crypto.createHmac('sha256', salt).update(ikm).digest();
    const cek = hkdfExpand(prk, Buffer.from('Content-Encoding: aes128gcm\0', 'utf8'), 16);
    const nonce = hkdfExpand(prk, Buffer.from('Content-Encoding: nonce\0', 'utf8'), 12);

    // 3. Encrypt plaintext + 0x02 final-record delimiter
    const padded = Buffer.concat([Buffer.from(plaintext, 'utf8'), Buffer.from([0x02])]);
    const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
    const ciphertext = Buffer.concat([cipher.update(padded), cipher.final(), cipher.getAuthTag()]);

    // 4. RFC 8291 header: salt (16) || rs (4, uint32BE=4096) || idlen (1, =65) || keyid (65)
    const rs = Buffer.alloc(4);
    rs.writeUInt32BE(4096, 0);
    const header = Buffer.concat([salt, rs, Buffer.from([asPublic.length]), asPublic]);
    return Buffer.concat([header, ciphertext]);
  } catch {
    return null;
  }
}

/**
 * Signs an RFC 8292 VAPID JWT using ES256 (P-256) via Node's native `node:crypto`.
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
      const pubBytes = base64UrlDecode(publicKey);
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
 * Non-blocking RFC 8291 + RFC 8292 VAPID Web Push dispatcher.
 * Encrypts `{ title, body, url }` with `aes128gcm` when client `p256dh` & `auth` keys are available,
 * and falls back cleanly to a signed wake-up signal otherwise.
 */
export function dispatchWebPushNotifications(
  subscriptions: WebPushSubscriptionTarget[],
  payload: { title: string; body: string; url?: string }
): void {
  if (typeof fetch !== 'function' || subscriptions.length === 0) return;
  const jsonPayload = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url ?? '/fr'
  });

  for (const sub of subscriptions) {
    if (!sub.endpoint.startsWith('https://')) continue;
    const vapid = buildVapidAuthHeader(sub.endpoint);
    if (!vapid) continue;

    const encryptedBody =
      sub.p256dh && sub.auth ? encryptRfc8291Payload(jsonPayload, sub.p256dh, sub.auth) : null;

    const headers: Record<string, string> = {
      TTL: '86400',
      Urgency: 'normal',
      Authorization: vapid.authorization,
      'Crypto-Key': vapid.cryptoKey
    };

    if (encryptedBody) {
      headers['Content-Encoding'] = 'aes128gcm';
      headers['Content-Type'] = 'application/octet-stream';
      headers['Content-Length'] = String(encryptedBody.length);
    }

    void fetch(sub.endpoint, {
      method: 'POST',
      headers,
      body: encryptedBody ? new Uint8Array(encryptedBody) : undefined,
      signal: AbortSignal.timeout(3000)
    }).catch(() => {
      // Non-blocking: in-app notification row is already persisted
    });
  }
}
