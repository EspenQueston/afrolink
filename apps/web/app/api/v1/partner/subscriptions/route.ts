import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createDataAccess, isEmailReservedForStaff, resolveExecutionMode } from '@afrolink/database';
import { generateTrackingReference } from '@afrolink/utils';
import { notifyAdminOfPartnerPlanRequest } from '@/lib/booking-email';
import { getRequestContext } from '@/lib/api-helpers';

export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 4_096;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkPlanRateLimit(ip: string): boolean {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const cur = rateBuckets.get(ip);
  if (!cur || cur.resetAt <= now) {
    rateBuckets.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (cur.count >= 5) return false;
  cur.count += 1;
  return true;
}

function getClientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0]?.trim() || 'unknown';
  return request.headers.get('x-real-ip') || 'local';
}

const partnerPlanRequestSchema = z
  .object({
    planCode: z.enum(['starter', 'verified', 'growth', 'business']),
    companyName: z.string().trim().min(2).max(120),
    contactName: z.string().trim().min(2).max(100),
    phoneOrWechat: z.string().trim().min(4).max(80),
    email: z.string().trim().email().max(160),
    cityCode: z.string().trim().min(2).max(40).default('guangzhou'),
    notes: z.string().trim().max(500).optional(),
    paymentMethod: z.enum(['wechat_pay', 'alipay', 'bank_transfer', 'free']).optional(),
    paymentProofUrl: z
      .string()
      .trim()
      .max(600)
      .refine(
        (v) => v.startsWith('/uploads/') || v.startsWith('https://') || v.startsWith('http://'),
        'Invalid payment proof URL'
      )
      .optional()
  })
  .strict();

async function mirrorToSupabaseCloud(record: {
  id: string;
  referenceCode: string;
  organizationId: string | null;
  planCode: string;
  status: string;
  companyName: string;
  contactName: string;
  phoneOrWechat: string;
  email: string;
  cityCode: string;
  creditsGranted: number;
  notes: string | null;
  paymentMethod?: string | null;
  paymentProofUrl?: string | null;
  adminEmailTo: string;
  adminEmailStatus: string;
}) {
  const url = process.env.SUPABASE_URL?.trim() || process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey || !url.startsWith('https://')) return;
  try {
    await fetch(`${url}/rest/v1/partner_subscriptions`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({
        id: record.id,
        reference_code: record.referenceCode,
        organization_id: record.organizationId,
        plan_code: record.planCode,
        status: record.status,
        company_name: record.companyName,
        contact_name: record.contactName,
        phone_or_wechat: record.phoneOrWechat,
        email: record.email,
        city_code: record.cityCode,
        credits_granted: record.creditsGranted,
        notes: record.notes,
        payment_method: record.paymentMethod ?? null,
        payment_proof_url: record.paymentProofUrl ?? null,
        admin_email_to: record.adminEmailTo,
        admin_email_status: record.adminEmailStatus
      })
    });
  } catch {
    // Non-blocking mirror; local/primary store already succeeded.
  }
}

export async function GET(request: Request) {
  try {
    const { repos, actor, requestId } = await getRequestContext(request);
    if (!actor?.email) {
      return NextResponse.json(
        { error: 'UNAUTHORIZED', message: 'Authentication required.' },
        { status: 401, headers: { 'X-Request-Id': requestId, 'Cache-Control': 'no-store' } }
      );
    }
    const items = await repos.partnerSubscriptions.listForPartner({ email: actor.email });
    return NextResponse.json(
      { items, activePlan: items.find((i) => i.status === 'active') ?? null },
      { status: 200, headers: { 'X-Request-Id': requestId, 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  if (!checkPlanRateLimit(ip)) {
    return NextResponse.json(
      { error: 'RATE_LIMITED', message: 'Too many requests. Please try again in a few minutes.' },
      { status: 429 }
    );
  }

  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'PAYLOAD_TOO_LARGE' }, { status: 413 });
  }

  let raw: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) {
      return NextResponse.json({ error: 'PAYLOAD_TOO_LARGE' }, { status: 413 });
    }
    raw = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: 'INVALID_JSON', message: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = partnerPlanRequestSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const input = parsed.data;
  if (isEmailReservedForStaff(input.email)) {
    return NextResponse.json(
      {
        error: 'STAFF_EMAIL_RESERVED',
        message:
          'Cette adresse e-mail appartient à un membre de l’équipe Admin AfroLink et ne peut pas être enregistrée comme partenaire.'
      },
      { status: 409 }
    );
  }
  const referenceCode = generateTrackingReference();

  let actorEmail: string | null = null;
  let organizationId: string | null = null;
  try {
    const ctx = await getRequestContext(request);
    actorEmail = ctx.actor?.email ?? null;
    if (ctx.actor?.userId) {
      const credits = await ctx.repos.partners.getCredits().catch(() => null);
      organizationId =
        credits && typeof credits === 'object' && 'organizationId' in credits
          ? String((credits as { organizationId?: string }).organizationId ?? '') || null
          : null;
    }
  } catch {
    // Guest submission is allowed on /partner/join.
  }

  const emailResult = await notifyAdminOfPartnerPlanRequest({
    referenceCode,
    planCode: input.planCode,
    companyName: input.companyName,
    contactName: input.contactName,
    phoneOrWechat: input.phoneOrWechat,
    email: input.email || actorEmail || '',
    cityCode: input.cityCode,
    notes: input.notes ?? null,
    paymentMethod: input.paymentMethod ?? (input.planCode === 'starter' ? 'free' : null),
    paymentProofUrl: input.paymentProofUrl ?? null
  });

  const repos = createDataAccess({ actor: null, mode: resolveExecutionMode() });
  const stored = await repos.partnerSubscriptions.createRequest({
    referenceCode,
    organizationId,
    planCode: input.planCode,
    companyName: input.companyName,
    contactName: input.contactName,
    phoneOrWechat: input.phoneOrWechat,
    email: input.email,
    cityCode: input.cityCode,
    notes: input.notes ?? null,
    paymentMethod: input.paymentMethod ?? (input.planCode === 'starter' ? 'free' : null),
    paymentProofUrl: input.paymentProofUrl ?? null,
    adminEmailTo: emailResult.to,
    adminEmailStatus: emailResult.status
  });

  void mirrorToSupabaseCloud(stored);

  return NextResponse.json(
    {
      ok: true,
      subscription: stored,
      referenceCode,
      adminEmailStatus: emailResult.status
    },
    { status: 201, headers: { 'Cache-Control': 'no-store' } }
  );
}
