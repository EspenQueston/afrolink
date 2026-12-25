import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { findPartnerPlan } from '@afrolink/config/billing';
import {
  getMemoryStore,
  persistMemoryStoreToDisk,
  syncMemoryStoreFromDisk
} from '@afrolink/database';
import { z } from '@afrolink/schemas';
import { generateTrackingReference } from '@afrolink/utils';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';
import { notifyAdminOfPartnerPlanRequest } from '@/lib/booking-email';

const changePlanSchema = z
  .object({
    targetPlanCode: z.enum(['starter', 'verified', 'growth', 'business']),
    paymentMethod: z.enum(['wechat_pay', 'alipay', 'free']).optional(),
    paymentProofUrl: z
      .string()
      .trim()
      .max(600)
      .refine(
        (v) => v.startsWith('/uploads/') || v.startsWith('https://') || v.startsWith('http://'),
        'Invalid payment proof URL'
      )
      .optional(),
    note: z.string().trim().max(300).optional()
  })
  .strict();

/**
 * POST /api/v1/partner/billing/change-plan
 * Allows a partner to Upgrade or Downgrade their subscription directly from Partner Account:
 * - Downgrade to Starter (free): takes effect immediately (remaining credits stay in wallet).
 * - Upgrade or paid plan switch: requires WeChat Pay / Alipay QR proof → queued for Admin approval.
 */
export async function POST(request: Request) {
  const { actor, requestId } = await getRequestContext(request);
  try {
    if (!actor || actor.isBlocked) {
      return NextResponse.json(
        { error: 'UNAUTHORIZED', message: 'Authentication required.' },
        { status: 401, headers: { 'X-Request-Id': requestId } }
      );
    }
    const orgId = actor.orgMemberships[0]?.organizationId;
    if (!orgId) {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Partner organization membership required.' },
        { status: 403, headers: { 'X-Request-Id': requestId } }
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = changePlanSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid plan change payload.' },
        { status: 400, headers: { 'X-Request-Id': requestId } }
      );
    }

    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const org = store.organizations.get(orgId);
    const profile = store.profiles.get(actor.userId);
    const email = (profile?.email ?? actor.email ?? 'partner@afrolink.app').trim().toLowerCase();
    const companyName = org?.displayName ?? profile?.displayName ?? 'Partner';
    const contactName = profile?.displayName ?? companyName;
    const phoneOrWechat = profile?.phoneE164 ?? email;
    const nowIso = new Date().toISOString();

    const matchingSubs = Array.from((store.partnerSubscriptions ?? new Map()).values())
      .filter((s) => s.organizationId === orgId || s.email.trim().toLowerCase() === email)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const currentActive = matchingSubs.find((s) => s.status === 'active') ?? null;
    const currentPlan = findPartnerPlan(currentActive?.planCode ?? 'starter');
    const targetPlan = findPartnerPlan(parsed.data.targetPlanCode);

    if (currentPlan.code === targetPlan.code) {
      return NextResponse.json(
        { error: 'SAME_PLAN', message: `You are already on the ${targetPlan.name} plan.` },
        { status: 400, headers: { 'X-Request-Id': requestId } }
      );
    }

    const direction: 'upgrade' | 'downgrade' =
      targetPlan.rank > currentPlan.rank ? 'upgrade' : 'downgrade';

    // Downgrade to Starter (free): immediate switch without payment proof (credits already owned are kept)
    if (targetPlan.code === 'starter') {
      if (currentActive) {
        currentActive.status = 'expired';
        currentActive.updatedAt = nowIso;
      }
      const subId = crypto.randomUUID();
      const refCode = generateTrackingReference();
      store.partnerSubscriptions.set(subId, {
        id: subId,
        referenceCode: refCode,
        organizationId: orgId,
        planCode: 'starter',
        status: 'active',
        companyName,
        contactName,
        phoneOrWechat,
        email,
        cityCode: 'guangzhou',
        creditsGranted: 0,
        notes: `Downgrade from ${currentPlan.name} to Starter${parsed.data.note ? ` · ${parsed.data.note}` : ''}`,
        paymentMethod: 'free',
        paymentProofUrl: null,
        adminEmailTo: process.env.AFROLINK_ADMIN_ALERT_EMAIL?.trim() || 'admin@afrolink.app',
        adminEmailStatus: 'logged_no_provider',
        activatedAt: nowIso,
        expiresAt: null,
        createdAt: nowIso,
        updatedAt: nowIso
      });
      store.auditLogs.unshift({
        id: crypto.randomUUID(),
        actorId: actor.userId,
        actorRole: 'partner',
        action: 'billing.plan_downgraded',
        resourceType: 'partner_subscription',
        resourceId: subId,
        requestId,
        ipTruncated: null,
        beforeRedacted: { planCode: currentPlan.code },
        afterRedacted: { planCode: 'starter' },
        createdAt: nowIso
      });
      persistMemoryStoreToDisk();

      return NextResponse.json(
        {
          ok: true,
          direction: 'downgrade',
          status: 'active',
          planCode: 'starter',
          message: 'Votre abonnement a été basculé sur Starter (gratuit). Vos crédits restants sont conservés.'
        },
        { status: 200, headers: { 'X-Request-Id': requestId } }
      );
    }

    // Paid Upgrade or Paid Tier Switch: require WeChat Pay / Alipay payment proof
    if (!parsed.data.paymentProofUrl) {
      return NextResponse.json(
        {
          error: 'PAYMENT_PROOF_REQUIRED',
          message: 'Veuillez téléverser votre preuve de paiement WeChat Pay ou Alipay.'
        },
        { status: 400, headers: { 'X-Request-Id': requestId } }
      );
    }

    const subId = crypto.randomUUID();
    const refCode = generateTrackingReference();
    const method = parsed.data.paymentMethod === 'alipay' ? 'alipay' : 'wechat_pay';

    const emailResult = await notifyAdminOfPartnerPlanRequest({
      referenceCode: refCode,
      planCode: targetPlan.code,
      companyName,
      contactName,
      phoneOrWechat,
      email,
      cityCode: 'guangzhou',
      paymentMethod: method,
      paymentProofUrl: parsed.data.paymentProofUrl,
      notes: `${direction.toUpperCase()} (${currentPlan.name} -> ${targetPlan.name})${parsed.data.note ? ` · ${parsed.data.note}` : ''}`
    }).catch(() => ({ status: 'logged_no_provider' as const, adminEmail: 'admin@afrolink.app' }));

    store.partnerSubscriptions.set(subId, {
      id: subId,
      referenceCode: refCode,
      organizationId: orgId,
      planCode: targetPlan.code,
      status: 'pending',
      companyName,
      contactName,
      phoneOrWechat,
      email,
      cityCode: 'guangzhou',
      creditsGranted: 0,
      notes: `${direction === 'upgrade' ? 'Upgrade' : 'Downgrade'} (${currentPlan.name} → ${targetPlan.name})${parsed.data.note ? ` · ${parsed.data.note}` : ''}`,
      paymentMethod: method,
      paymentProofUrl: parsed.data.paymentProofUrl,
      adminEmailTo: 'adminEmail' in emailResult ? emailResult.adminEmail : 'admin@afrolink.app',
      adminEmailStatus: emailResult.status,
      activatedAt: null,
      expiresAt: null,
      createdAt: nowIso,
      updatedAt: nowIso
    });
    persistMemoryStoreToDisk();

    return NextResponse.json(
      {
        ok: true,
        direction,
        status: 'pending',
        referenceCode: refCode,
        planCode: targetPlan.code,
        message:
          direction === 'upgrade'
            ? `Demande d’upgrade vers ${targetPlan.name} envoyée (${refCode}). Activation dès validation de votre preuve.`
            : `Demande de changement vers ${targetPlan.name} enregistrée (${refCode}).`
      },
      { status: 201, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
