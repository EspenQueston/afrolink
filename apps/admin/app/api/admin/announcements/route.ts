import { z } from 'zod';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext
} from '@/lib/admin-api';

export const dynamic = 'force-dynamic';

const publishSchema = z
  .object({
    titleFr: z.string().trim().min(3).max(140),
    titleEn: z.string().trim().max(140).optional(),
    bodyFr: z.string().trim().min(5).max(500),
    bodyEn: z.string().trim().max(500).optional(),
    audience: z.enum(['all', 'buyers', 'partners']).default('all'),
    ctaHref: z
      .string()
      .trim()
      .max(240)
      .refine((v) => v === '' || (v.startsWith('/') && !v.startsWith('//')), 'Internal path required')
      .nullable()
      .optional(),
    expiresAfterDays: z.number().int().min(1).max(30).default(7),
    sendEmail: z.boolean().default(true)
  })
  .strict();

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function dispatchResendUpdates(params: {
  announcementId: string;
  titleFr: string;
  titleEn: string;
  bodyFr: string;
  bodyEn: string;
  ctaHref: string | null;
  recipients: Array<{ email: string; displayName: string; locale: string }>;
}): Promise<number> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (!resendKey || params.recipients.length === 0) return 0;
  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    process.env.AFROLINK_FROM_EMAIL?.trim() ||
    'AfroLink <onboarding@resend.dev>';
  const webUrl = (process.env.NEXT_PUBLIC_WEB_URL?.trim() || 'http://localhost:3100').replace(
    /\/+$/,
    ''
  );
  let sentCount = 0;
  for (const r of params.recipients.slice(0, 50)) {
    const isEn = r.locale === 'en';
    const title = isEn ? params.titleEn : params.titleFr;
    const body = isEn ? params.bodyEn : params.bodyFr;
    const ctaUrl = params.ctaHref
      ? `${webUrl}/${isEn ? 'en' : 'fr'}${params.ctaHref.startsWith('/') ? params.ctaHref : `/${params.ctaHref}`}`
      : `${webUrl}/${isEn ? 'en' : 'fr'}`;
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:540px;margin:0 auto;padding:20px;border:1px solid #E2E7DC;border-radius:16px;">
        <p style="font-size:11px;font-weight:800;letter-spacing:1.2px;color:#064E3B;text-transform:uppercase;margin:0;">
          AfroLink · ${isEn ? 'Platform Update' : 'Nouveauté Plateforme'}
        </p>
        <h2 style="margin:8px 0 12px;color:#0B1F17;">${escapeHtml(title)}</h2>
        <p style="margin:0 0 16px;color:#4B5B53;line-height:1.5;">${escapeHtml(body)}</p>
        <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;background:#064E3B;color:#FFFFFF;text-decoration:none;font-weight:800;padding:10px 18px;border-radius:10px;font-size:13px;">
          ${isEn ? 'Open AfroLink →' : 'Voir sur AfroLink →'}
        </a>
      </div>
    `;
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': `ann-${params.announcementId}-${r.email.toLowerCase()}`
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [r.email],
          subject: `[AfroLink] ${title}`,
          html
        })
      });
      if (res.ok) sentCount += 1;
    } catch {
      // Continue with remaining recipients
    }
  }
  return sentCount;
}

export async function GET(request: Request) {
  const { repos, requestId } = await getAdminRequestContext(request);
  try {
    await repos.auth.requireStaffPermission('moderation:act');
    const items = await repos.announcements.listActive('all');
    return adminJsonResponse({ items }, 200, { 'X-Request-Id': requestId });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}

export async function POST(request: Request) {
  const { repos, requestId } = await getAdminRequestContext(request);
  try {
    const raw = await request.json();
    const parsed = publishSchema.parse(raw);
    const result = await repos.announcements.adminPublish(parsed);
    let emailsSentCount = 0;
    if (parsed.sendEmail && result.recipientEmails.length > 0) {
      emailsSentCount = await dispatchResendUpdates({
        announcementId: result.announcement.id,
        titleFr: result.announcement.titleFr,
        titleEn: result.announcement.titleEn,
        bodyFr: result.announcement.bodyFr,
        bodyEn: result.announcement.bodyEn,
        ctaHref: result.announcement.ctaHref,
        recipients: result.recipientEmails
      });
      await repos.announcements.adminRecordEmailDelivery(result.announcement.id, emailsSentCount);
    }
    return adminJsonResponse(
      {
        announcement: { ...result.announcement, emailsSentCount },
        notifiedUsersCount: result.notifiedUsersCount,
        emailsSentCount
      },
      201,
      { 'X-Request-Id': requestId }
    );
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}
