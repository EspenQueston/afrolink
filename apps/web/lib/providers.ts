import crypto from 'node:crypto';
import { createStructuredLogger } from '@afrolink/observability';

const log = createStructuredLogger({
  service: 'web',
  environment: process.env.AFROLINK_ENV ?? 'development',
  version: process.env.AFROLINK_RELEASE ?? '0.1.0'
});

export interface TransactionalEmailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
  tag?: string;
}

export interface ProviderDeliveryResult {
  delivered: boolean;
  provider: 'resend' | 'expo_push' | 'sentry' | 'local_sandbox';
  externalId?: string;
  error?: string;
}

/**
 * Branded AfroLink HTML email wrapper (strictly 5 brand colors).
 */
export function renderBrandedEmailHtml(params: {
  title: string;
  bodyLines: string[];
  ctaLabel?: string;
  ctaUrl?: string;
  referenceCode?: string;
}): string {
  const paragraphs = params.bodyLines
    .map(
      (line) =>
        `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#0B1F17;">${line}</p>`
    )
    .join('');
  const refBadge = params.referenceCode
    ? `<div style="margin:0 0 16px;display:inline-block;padding:6px 12px;border-radius:999px;background:#ECFDF5;color:#064E3B;font-family:monospace;font-size:13px;font-weight:700;">${params.referenceCode}</div>`
    : '';
  const cta =
    params.ctaLabel && params.ctaUrl
      ? `<p style="margin:20px 0 0;"><a href="${params.ctaUrl}" style="display:inline-block;padding:12px 22px;border-radius:12px;background:#064E3B;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;">${params.ctaLabel}</a></p>`
      : '';

  return `<!doctype html><html><body style="margin:0;padding:24px;background:#F3F5EE;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:20px;border:1px solid #E2E7DC;border-top:4px solid #064E3B;padding:28px;">
    <div style="margin-bottom:18px;font-size:20px;font-weight:900;color:#064E3B;">Afro<span style="color:#F59E0B;">Link</span></div>
    ${refBadge}
    <h1 style="margin:0 0 14px;font-size:18px;font-weight:800;color:#0B1F17;">${params.title}</h1>
    ${paragraphs}
    ${cta}
    <hr style="margin:24px 0 14px;border:none;border-top:1px solid #E2E7DC;"/>
    <p style="margin:0;font-size:11px;color:#5F6E66;">AfroLink · Province du Guangdong, Chine · Contact masqué jusqu’à acceptation.</p>
  </div>
</body></html>`;
}

/**
 * Transactional email adapter (§5.11):
 * - Production: dispatches via Resend HTTP API when `RESEND_API_KEY` is configured.
 * - Local/Pilot: structured pseudonymized log (zero secret/PII leakage).
 */
export async function sendTransactionalEmail(
  input: TransactionalEmailInput & { idempotencyKey?: string }
): Promise<ProviderDeliveryResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromAddress =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    process.env.AFROLINK_EMAIL_FROM?.trim() ||
    'AfroLink <onboarding@resend.dev>';

  if (!apiKey) {
    log.info('email.sandbox_dispatched', {
      requestId: crypto.randomUUID(),
      meta: {
        tag: input.tag ?? 'transactional',
        subject: input.subject
      }
    });
    return { delivered: true, provider: 'local_sandbox', externalId: `sandbox-${crypto.randomUUID().slice(0, 8)}` };
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json'
  };
  if (input.idempotencyKey) {
    headers['Idempotency-Key'] = input.idempotencyKey;
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          from: fromAddress,
          to: [input.to],
          subject: input.subject,
          html: input.html,
          text: input.text
        })
      });
      if (res.ok) {
        const data = (await res.json()) as { id?: string };
        return { delivered: true, provider: 'resend', externalId: data.id };
      }
      if ((res.status === 429 || res.status >= 500) && attempt === 0) {
        const retryAfter = Number(res.headers.get('retry-after') ?? '1');
        await new Promise((r) => setTimeout(r, Math.min(Math.max(retryAfter, 1), 3) * 1000));
        continue;
      }
      return { delivered: false, provider: 'resend', error: `HTTP ${res.status}` };
    } catch (err) {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 500));
        continue;
      }
      return {
        delivered: false,
        provider: 'resend',
        error: err instanceof Error ? err.message : 'Network error'
      };
    }
  }
  return { delivered: false, provider: 'resend', error: 'Retry exhausted' };
}

export interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, string | number | boolean>;
}

/**
 * Expo Push Notification gateway adapter (§5.11):
 * Sends real push batches to Expo Push API for valid ExponentPushToken[...] tokens.
 */
export async function sendExpoPushNotifications(
  messages: readonly ExpoPushMessage[]
): Promise<ProviderDeliveryResult> {
  const valid = messages.filter((m) => /^ExponentPushToken\[.+\]$/.test(m.to));
  if (valid.length === 0) {
    return { delivered: true, provider: 'local_sandbox' };
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Encoding': 'gzip, deflate',
    'Content-Type': 'application/json'
  };
  const accessToken = process.env.EXPO_ACCESS_TOKEN?.trim();
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  try {
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers,
      body: JSON.stringify(valid.map((m) => ({ ...m, sound: 'default' })))
    });
    if (!res.ok) {
      return { delivered: false, provider: 'expo_push', error: `HTTP ${res.status}` };
    }
    return { delivered: true, provider: 'expo_push' };
  } catch (err) {
    return {
      delivered: false,
      provider: 'expo_push',
      error: err instanceof Error ? err.message : 'Network error'
    };
  }
}

/**
 * Lightweight zero-SDK Sentry HTTP envelope forwarder (§6.5):
 * Forwards sanitized server errors to Sentry when `SENTRY_DSN` is configured.
 */
export async function captureServerException(
  err: unknown,
  context: { requestId?: string; route?: string; actorRole?: string } = {}
): Promise<ProviderDeliveryResult> {
  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn) {
    log.error('server.exception_captured', {
      requestId: context.requestId ?? crypto.randomUUID(),
      meta: {
        route: context.route ?? 'unknown',
        message: err instanceof Error ? err.message : String(err)
      }
    });
    return { delivered: false, provider: 'local_sandbox' };
  }

  try {
    const parsed = new URL(dsn);
    const publicKey = parsed.username;
    const projectId = parsed.pathname.replace(/^\/+/, '');
    const endpoint = `${parsed.protocol}//${parsed.host}/api/${projectId}/envelope/`;
    const eventId = crypto.randomUUID().replace(/-/g, '');
    const header = JSON.stringify({ event_id: eventId, dsn });
    const itemHeader = JSON.stringify({ type: 'event' });
    const payload = JSON.stringify({
      event_id: eventId,
      timestamp: Date.now() / 1000,
      platform: 'node',
      level: 'error',
      environment: process.env.AFROLINK_ENV ?? 'development',
      tags: {
        route: context.route ?? 'unknown',
        actorRole: context.actorRole ?? 'anon'
      },
      extra: { requestId: context.requestId },
      exception: {
        values: [
          {
            type: err instanceof Error ? err.name : 'Error',
            value: err instanceof Error ? err.message : String(err)
          }
        ]
      }
    });

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-sentry-envelope',
        'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${publicKey}`
      },
      body: `${header}\n${itemHeader}\n${payload}\n`
    });
    return { delivered: res.ok, provider: 'sentry', externalId: eventId };
  } catch (sendErr) {
    return {
      delivered: false,
      provider: 'sentry',
      error: sendErr instanceof Error ? sendErr.message : 'Network error'
    };
  }
}

export function getProviderReadinessSummary() {
  return {
    emailProvider: process.env.RESEND_API_KEY?.trim() ? 'resend' : 'local_sandbox',
    pushProvider: process.env.EXPO_ACCESS_TOKEN?.trim() ? 'expo_push_authenticated' : 'expo_push_ready',
    sentryConfigured: Boolean(process.env.SENTRY_DSN?.trim()),
    cronSecretConfigured: Boolean(
      (process.env.AFROLINK_CRON_SECRET ?? process.env.WEBHOOK_SIGNING_SECRET)?.trim()
    )
  };
}
