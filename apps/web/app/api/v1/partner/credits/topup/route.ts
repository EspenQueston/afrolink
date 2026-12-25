import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { findTopUpPack } from '@afrolink/config/billing';
import {
  getMemoryStore,
  persistMemoryStoreToDisk,
  syncMemoryStoreFromDisk
} from '@afrolink/database';
import { z } from '@afrolink/schemas';
import { generateTrackingReference } from '@afrolink/utils';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';
import { notifyAdminOfPartnerPlanRequest } from '@/lib/booking-email';

const topUpSchema = z
  .object({
    packCode: z.enum(['topup_3', 'topup_5', 'topup_10', 'topup_15']),
    paymentMethod: z.enum(['wechat_pay', 'alipay']),
    paymentProofUrl: z
      .string()
      .trim()
      .min(4)
      .max(600)
      .refine(
        (v) => v.startsWith('/uploads/') || v.startsWith('https://') || v.startsWith('http://'),
        'Invalid payment proof URL'
      )
  })
  .strict();

/**
 * POST /api/v1/partner/credits/topup
 * Open to ALL active partners (subscribed or Starter/unsubscribed).
 * Submits a Top-Up pack (3, 5, 10, or 15 credits) with WeChat Pay / Alipay proof for Admin validation.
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
    const parsed = topUpSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'VALIDATION_ERROR',
          message: 'Choisissez un pack (3, 5, 10 ou 15 crédits) et téléversez votre preuve de paiement.'
        },
        { status: 400, headers: { 'X-Request-Id': requestId } }
      );
    }

    const pack = findTopUpPack(parsed.data.packCode);
    if (!pack) {
      return NextResponse.json(
        { error: 'INVALID_PACK', message: 'Pack de crédits invalide.' },
        { status: 400, headers: { 'X-Request-Id': requestId } }
      );
    }

    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const org = store.organizations.get(orgId);
    const profile = store.profiles.get(actor.userId);
    const companyName = org?.displayName ?? profile?.displayName ?? 'Partner';
    const email = (profile?.email ?? actor.email ?? 'partner@afrolink.app').trim().toLowerCase();
    const nowIso = new Date().toISOString();
    const id = crypto.randomUUID();
    const referenceCode = `TU-${generateTrackingReference().slice(-8)}`;

    store.creditTopUpRequests.set(id, {
      id,
      referenceCode,
      organizationId: orgId,
      userId: actor.userId,
      companyName,
      email,
      packCode: pack.code,
      credits: pack.credits,
      amountUsd: pack.priceUsd,
      paymentMethod: parsed.data.paymentMethod,
      paymentProofUrl: parsed.data.paymentProofUrl,
      status: 'pending',
      reviewNote: null,
      reviewedBy: null,
      reviewedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso
    });

    store.auditLogs.unshift({
      id: crypto.randomUUID(),
      actorId: actor.userId,
      actorRole: 'partner',
      action: 'credits.topup_requested',
      resourceType: 'credit_topup',
      resourceId: id,
      requestId,
      ipTruncated: null,
      beforeRedacted: null,
      afterRedacted: {
        referenceCode,
        organizationId: orgId,
        credits: pack.credits,
        paymentMethod: parsed.data.paymentMethod
      },
      createdAt: nowIso
    });
    persistMemoryStoreToDisk();

    // Notify Admin via email (Resend when configured) — Admin Bell reads creditTopUpRequests live
    void notifyAdminOfPartnerPlanRequest({
      referenceCode,
      planCode: 'starter',
      companyName,
      contactName: profile?.displayName ?? companyName,
      phoneOrWechat: profile?.phoneE164 ?? email,
      email,
      cityCode: 'guangzhou',
      paymentMethod: parsed.data.paymentMethod,
      paymentProofUrl: parsed.data.paymentProofUrl,
      notes: `TOP-UP CRÉDITS : +${pack.credits} crédits (${pack.labelFr}) · $${pack.priceUsd}`
    }).catch(() => {});

    return NextResponse.json(
      {
        ok: true,
        topUp: {
          id,
          referenceCode,
          packCode: pack.code,
          credits: pack.credits,
          amountUsd: pack.priceUsd,
          paymentMethod: parsed.data.paymentMethod,
          status: 'pending',
          createdAt: nowIso
        },
        message: `Rechargement de +${pack.credits} crédits envoyé (${referenceCode}). Validation rapide par l’équipe.`
      },
      { status: 201, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
