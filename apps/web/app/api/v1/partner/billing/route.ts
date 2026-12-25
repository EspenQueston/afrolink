import { NextResponse } from 'next/server';
import {
  CREDIT_TOPUP_PACKS,
  PARTNER_PLAN_CATALOG,
  findPartnerPlan
} from '@afrolink/config/billing';
import {
  getMemoryStore,
  syncMemoryStoreFromDisk
} from '@afrolink/database';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/partner/billing
 * Returns the partner's active subscription (plan, start/end dates, remaining days, included features),
 * current credit balance, Top-Up packs (3/5/10/15), payment QR config, pending requests, and ledger.
 */
export async function GET(request: Request) {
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

    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const emailLower = (actor.email ?? '').trim().toLowerCase();

    const matchingSubs = Array.from((store.partnerSubscriptions ?? new Map()).values())
      .filter(
        (s) =>
          s.organizationId === orgId ||
          (emailLower && s.email.trim().toLowerCase() === emailLower)
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const activeSub =
      matchingSubs.find((s) => s.status === 'active') ?? null;
    const pendingSub =
      matchingSubs.find((s) => s.status === 'pending') ?? null;

    const currentTier = activeSub?.planCode ?? 'starter';
    const planSpec = findPartnerPlan(currentTier);

    const nowMs = Date.now();
    const startedAt = activeSub?.activatedAt ?? activeSub?.createdAt ?? null;
    const expiresAt = activeSub?.expiresAt ?? null;
    let daysRemaining: number | null = null;
    let totalPeriodDays = 30;
    let progressPercent = 0;

    if (startedAt && expiresAt) {
      const startMs = Date.parse(startedAt);
      const endMs = Date.parse(expiresAt);
      if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
        totalPeriodDays = Math.max(1, Math.round((endMs - startMs) / (24 * 3600 * 1000)));
        daysRemaining = Math.max(0, Math.ceil((endMs - nowMs) / (24 * 3600 * 1000)));
        progressPercent = Math.max(
          0,
          Math.min(100, Math.round(((nowMs - startMs) / (endMs - startMs)) * 100))
        );
      }
    }

    const walletBalance = store.creditWallets.get(orgId) ?? 0;

    const topUpRequests = Array.from((store.creditTopUpRequests ?? new Map()).values())
      .filter((t) => t.organizationId === orgId || t.userId === actor.userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 20);

    const ledger = store.creditLedger
      .filter((e) => e.organizationId === orgId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 25)
      .map((e) => ({
        id: e.id,
        delta: e.delta,
        reason: e.entryReason,
        externalRef: e.externalRef,
        createdAt: e.createdAt
      }));

    return NextResponse.json(
      {
        organizationId: orgId,
        walletBalance,
        creditPerRequest: 1,
        subscription: {
          planCode: planSpec.code,
          planName: planSpec.name,
          monthlyUsd: planSpec.monthlyUsd,
          includedMonthlyCredits: planSpec.includedMonthlyCredits,
          featuresFr: planSpec.featuresFr,
          featuresEn: planSpec.featuresEn,
          status: activeSub ? activeSub.status : 'active',
          startedAt,
          expiresAt,
          daysRemaining,
          totalPeriodDays,
          progressPercent,
          referenceCode: activeSub?.referenceCode ?? null
        },
        pendingPlanChange: pendingSub
          ? {
              id: pendingSub.id,
              referenceCode: pendingSub.referenceCode,
              planCode: pendingSub.planCode,
              status: pendingSub.status,
              paymentMethod: pendingSub.paymentMethod,
              createdAt: pendingSub.createdAt
            }
          : null,
        plans: PARTNER_PLAN_CATALOG,
        topUpPacks: CREDIT_TOPUP_PACKS,
        topUpRequests,
        ledger,
        paymentConfig: {
      wechatQrUrl: store.platformPaymentConfig?.wechatQrUrl || '/images/payment-qr-default.jpg',
      alipayQrUrl: store.platformPaymentConfig?.alipayQrUrl || '/images/payment-qr-default.jpg',
      wechatAccountName: store.platformPaymentConfig?.wechatAccountName || 'Zeke Zikey 孟德',
      alipayAccountName: store.platformPaymentConfig?.alipayAccountName || 'Zeke Zikey 孟德'
    }
      },
      { status: 200, headers: { 'X-Request-Id': requestId, 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
