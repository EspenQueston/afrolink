import crypto from 'node:crypto';
import {
  getMemoryStore,
  persistMemoryStoreToDisk,
  resolveExecutionMode,
  syncMemoryStoreFromDisk,
  withRlsSession,
  type RepositoryActor,
  type StoredSponsoredCampaign
} from '@afrolink/database';
import { computeBayesianCtr, computeBudgetPacingFactor } from '@afrolink/domain';

export type PlanTier = 'starter' | 'verified' | 'growth' | 'business';

export interface CommercialPlan {
  tier: PlanTier;
  name: string;
  monthlyUsd: number;
  includedMonthlyCredits: number;
  highlights: string[];
}

export const AFROLINK_PLANS: readonly CommercialPlan[] = [
  {
    tier: 'starter',
    name: 'Starter',
    monthlyUsd: 0,
    includedMonthlyCredits: 0,
    highlights: [
      '1 fiche publique revendiquée',
      'Messagerie chiffrée & leads B2B',
      '0 crédit (Top-Up $1/crédit)',
      'Campagnes payantes disponibles'
    ]
  },
  {
    tier: 'verified',
    name: 'Verified',
    monthlyUsd: 9.99,
    includedMonthlyCredits: 10,
    highlights: [
      '10 crédits / mois',
      '⚡ File KYB prioritaire (Rang 1)',
      'Priorité Matching B2B (+6 pts)',
      '1 fiche · Campagnes dès $25'
    ]
  },
  {
    tier: 'growth',
    name: 'Growth',
    monthlyUsd: 19.99,
    includedMonthlyCredits: 25,
    highlights: [
      '25 crédits / mois',
      '1 placement sponsorisé inclus ($25 val.)',
      'Jusqu’à 3 fiches · Matching (+12 pts)',
      '⚡ File KYB prioritaire (Rang 2)'
    ]
  },
  {
    tier: 'business',
    name: 'Business',
    monthlyUsd: 199,
    includedMonthlyCredits: 120,
    highlights: [
      '120 crédits / mois',
      '2 placements sponsorisés inclus ($120 val.)',
      'Fiches illimitées · Matching (+18 pts)',
      '⚡ File KYB (Rang 3) & Account Manager'
    ]
  }
] as const;

export interface PartnerCrmItem {
  organizationId: string;
  displayName: string;
  legalName: string;
  trustStatus: string;
  status: string;
  verificationExpiresAt: string | null;
  creditBalance: number;
  activePlan: PlanTier;
  leadsReceived: number;
  leadsAccepted: number;
  dealsWon: number;
}

export interface CampaignItem {
  id: string;
  organizationId: string;
  organizationName: string;
  name: string;
  status: 'pending' | 'draft' | 'active' | 'paused' | 'ended' | 'rejected';
  budgetUsd: number;
  spentUsd: number;
  bidCpcUsd: number;
  startsAt: string;
  endsAt: string;
  slotKey: string;
  targetCityCode: string | null;
  targetCategoryKey: string | null;
  listingId: string | null;
  impressionsCount: number;
  clicksCount: number;
  maxImpressions: number | null;
  dailyFrequencyCap: number;
  usesPlanSlot?: boolean;
  paymentMethod?: 'plan_included' | 'wechat_pay' | 'alipay' | 'admin';
  paymentProofUrl?: string | null;
  /** Live AdRank B2B telemetry computed by @afrolink/domain */
  pCtrPercent: number;
  eCpmUsd: number;
  pacingFactor: number;
}

export interface SubscriptionItem {
  id: string;
  organizationId: string;
  organizationName: string;
  tier: PlanTier;
  status: 'active' | 'past_due' | 'cancelled' | 'trial';
  periodStart: string;
  periodEnd: string;
  externalInvoiceRef: string | null;
  createdAt: string;
}

interface CommercialMemoryState {
  subscriptions: SubscriptionItem[];
}

const GLOBAL_KEY = '__AFROLINK_COMMERCIAL_MEMORY__';

function getCommercialMemory(): CommercialMemoryState {
  const g = globalThis as Record<string, unknown>;
  if (!g[GLOBAL_KEY]) {
    const store = getMemoryStore();
    const orgs = Array.from(store.organizations.values());
    const firstOrg = orgs[0];
    const secondOrg = orgs[1] ?? firstOrg;
    const now = new Date();
    const start = now.toISOString().slice(0, 10);
    const end = new Date(now.getTime() + 30 * 86400 * 1000).toISOString().slice(0, 10);

    g[GLOBAL_KEY] = {
      subscriptions: [
        ...(firstOrg
          ? [
              {
                id: 'sub-pilot-01',
                organizationId: firstOrg.id,
                organizationName: firstOrg.displayName,
                tier: 'growth' as PlanTier,
                status: 'active' as const,
                periodStart: start,
                periodEnd: end,
                externalInvoiceRef: 'INV-AFL-2026-001',
                createdAt: now.toISOString()
              }
            ]
          : []),
        ...(secondOrg && secondOrg.id !== firstOrg?.id
          ? [
              {
                id: 'sub-pilot-02',
                organizationId: secondOrg.id,
                organizationName: secondOrg.displayName,
                tier: 'verified' as PlanTier,
                status: 'active' as const,
                periodStart: start,
                periodEnd: end,
                externalInvoiceRef: 'INV-AFL-2026-002',
                createdAt: now.toISOString()
              }
            ]
          : [])
      ]
    } satisfies CommercialMemoryState;
  }
  return g[GLOBAL_KEY] as CommercialMemoryState;
}

export async function listPartnersCrm(actor: RepositoryActor): Promise<PartnerCrmItem[]> {
  if (resolveExecutionMode() === 'postgres') {
    return withRlsSession(actor, async (tx) => {
      const rows = await tx<
        Array<{
          id: string;
          display_name: string;
          legal_name: string;
          trust_status: string;
          status: string;
          verification_expires_at: Date | null;
          balance: number | null;
          leads_received: number;
          leads_accepted: number;
          deals_won: number;
          tier: PlanTier | null;
        }>
      >`
        select o.id, o.display_name, o.legal_name, o.trust_status::text as trust_status,
               o.status, o.verification_expires_at,
               coalesce(cw.balance, 0)::int as balance,
               coalesce((select count(*)::int from public.request_assignments ra where ra.organization_id = o.id), 0) as leads_received,
               coalesce((select count(*)::int from public.request_assignments ra where ra.organization_id = o.id and ra.status in ('accepted','contacted','quoted','won','lost')), 0) as leads_accepted,
               coalesce((select count(*)::int from public.request_assignments ra where ra.organization_id = o.id and ra.status = 'won'), 0) as deals_won,
               (select p.tier::text from public.subscriptions s join public.plans p on p.id = s.plan_id where s.organization_id = o.id and s.status = 'active' order by s.created_at desc limit 1) as tier
        from public.organizations o
        left join public.credit_wallets cw on cw.organization_id = o.id
        order by o.created_at desc
      `;
      return rows.map((r) => ({
        organizationId: r.id,
        displayName: r.display_name,
        legalName: r.legal_name,
        trustStatus: r.trust_status,
        status: r.status,
        verificationExpiresAt: r.verification_expires_at ? r.verification_expires_at.toISOString() : null,
        creditBalance: r.balance ?? 0,
        activePlan: r.tier ?? 'starter',
        leadsReceived: r.leads_received,
        leadsAccepted: r.leads_accepted,
        dealsWon: r.deals_won
      }));
    });
  }

  const store = getMemoryStore();
  const commercial = getCommercialMemory();
  const assignments = Array.from(store.requestAssignments.values());
  return Array.from(store.organizations.values()).map((org) => {
    const orgAssignments = assignments.filter((a) => a.organizationId === org.id);
    const activeSub = commercial.subscriptions.find((s) => s.organizationId === org.id && s.status === 'active');
    return {
      organizationId: org.id,
      displayName: org.displayName,
      legalName: org.legalName,
      trustStatus: org.trustStatus,
      status: org.status,
      verificationExpiresAt: org.verificationExpiresAt,
      creditBalance: store.creditWallets.get(org.id) ?? 0,
      activePlan: activeSub?.tier ?? 'starter',
      leadsReceived: orgAssignments.length,
      leadsAccepted: orgAssignments.filter((a) => ['accepted', 'contacted', 'quoted', 'won', 'lost'].includes(a.status)).length,
      dealsWon: orgAssignments.filter((a) => a.status === 'won').length
    };
  });
}

function enrichCampaignItem(c: StoredSponsoredCampaign): CampaignItem {
  const nowMs = Date.now();
  const pCtr = computeBayesianCtr(c.impressionsCount, c.clicksCount);
  const eCpmUsd = Number((c.bidCpcUsd * pCtr * 1000).toFixed(2));
  const pacingFactor = Number(
    computeBudgetPacingFactor(c.startsAt, c.endsAt, c.budgetUsd, c.spentUsd, nowMs).toFixed(2)
  );
  return {
    id: c.id,
    organizationId: c.organizationId,
    organizationName: c.organizationName,
    name: c.name,
    status: c.status,
    budgetUsd: c.budgetUsd,
    spentUsd: c.spentUsd,
    bidCpcUsd: c.bidCpcUsd,
    startsAt: c.startsAt,
    endsAt: c.endsAt,
    slotKey: c.slotKey,
    targetCityCode: c.targetCityCode,
    targetCategoryKey: c.targetCategoryKey,
    listingId: c.listingId,
    impressionsCount: c.impressionsCount,
    clicksCount: c.clicksCount,
    maxImpressions: c.maxImpressions,
    dailyFrequencyCap: c.dailyFrequencyCap,
    usesPlanSlot: c.usesPlanSlot,
    paymentMethod: c.paymentMethod,
    paymentProofUrl: c.paymentProofUrl ?? null,
    pCtrPercent: Number((pCtr * 100).toFixed(2)),
    eCpmUsd,
    pacingFactor
  };
}

export async function listCampaigns(actor: RepositoryActor): Promise<CampaignItem[]> {
  if (resolveExecutionMode() === 'postgres') {
    return withRlsSession(actor, async (tx) => {
      const rows = await tx<
        Array<{
          id: string;
          organization_id: string;
          organization_name: string;
          name: string;
          status: CampaignItem['status'];
          budget_usd: string;
          starts_at: Date;
          ends_at: Date;
          slot_key: string | null;
          target_city_code: string | null;
          listing_id: string | null;
          impressions_count: number | null;
          max_impressions: number | null;
        }>
      >`
        select c.id, c.organization_id, o.display_name as organization_name, c.name, c.status,
               c.budget_usd, c.starts_at, c.ends_at,
               p.slot_key, p.target_city_code, p.listing_id, p.impressions_count, p.max_impressions
        from public.campaigns c
        join public.organizations o on o.id = c.organization_id
        left join public.placements p on p.campaign_id = c.id
        order by c.starts_at desc
      `;
      return rows.map((r) =>
        enrichCampaignItem({
          id: r.id,
          organizationId: r.organization_id,
          organizationName: r.organization_name,
          listingId: r.listing_id ?? '',
          listingSlug: '',
          name: r.name,
          status: r.status,
          slotKey: (r.slot_key as StoredSponsoredCampaign['slotKey']) ?? 'search_top_card',
          targetCityCode: r.target_city_code,
          targetCategoryKey: null,
          bidCpcUsd: 0.35,
          budgetUsd: Number(r.budget_usd) || 0,
          spentUsd: 0,
          impressionsCount: r.impressions_count ?? 0,
          clicksCount: 0,
          maxImpressions: r.max_impressions,
          dailyFrequencyCap: 3,
          startsAt: r.starts_at.toISOString(),
          endsAt: r.ends_at.toISOString(),
          createdAt: r.starts_at.toISOString()
        })
      );
    });
  }
  syncMemoryStoreFromDisk();
  const store = getMemoryStore();
  return Array.from(store.sponsoredCampaigns.values())
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .map(enrichCampaignItem);
}

export async function createCampaign(
  actor: RepositoryActor,
  input: {
    organizationId: string;
    name: string;
    budgetUsd: number;
    bidCpcUsd?: number;
    dailyFrequencyCap?: number;
    startsAt: string;
    endsAt: string;
    slotKey: 'search_top_card' | 'city_banner' | 'guide_sponsor';
    targetCityCode: string | null;
    targetCategoryKey?: string | null;
    listingId?: string | null;
    maxImpressions?: number | null;
  }
): Promise<CampaignItem> {
  const bidCpcUsd = Math.max(0.05, Number(input.bidCpcUsd ?? 0.35));
  const dailyFrequencyCap = Math.min(20, Math.max(1, Math.floor(input.dailyFrequencyCap ?? 3)));

  if (resolveExecutionMode() === 'postgres') {
    return withRlsSession(actor, async (tx) => {
      const id = crypto.randomUUID();
      await tx`
        insert into public.campaigns (id, organization_id, name, starts_at, ends_at, budget_usd, status)
        values (${id}::uuid, ${input.organizationId}::uuid, ${input.name}, ${input.startsAt}::timestamptz, ${input.endsAt}::timestamptz, ${input.budgetUsd}, 'active')
      `;
      if (input.listingId) {
        await tx`
          insert into public.placements (campaign_id, listing_id, slot_key, target_city_code, max_impressions)
          values (${id}::uuid, ${input.listingId}::uuid, ${input.slotKey}, ${input.targetCityCode ?? 'guangzhou'}, ${input.maxImpressions ?? null})
        `;
      }
      const orgs = await tx<Array<{ display_name: string }>>`
        select display_name from public.organizations where id = ${input.organizationId}::uuid limit 1
      `;
      return enrichCampaignItem({
        id,
        organizationId: input.organizationId,
        organizationName: orgs[0]?.display_name ?? input.organizationId,
        listingId: input.listingId ?? '',
        listingSlug: '',
        name: input.name,
        status: 'active',
        slotKey: input.slotKey,
        targetCityCode: input.targetCityCode,
        targetCategoryKey: input.targetCategoryKey ?? null,
        bidCpcUsd,
        budgetUsd: input.budgetUsd,
        spentUsd: 0,
        impressionsCount: 0,
        clicksCount: 0,
        maxImpressions: input.maxImpressions ?? null,
        dailyFrequencyCap,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        createdAt: new Date().toISOString()
      });
    });
  }

  syncMemoryStoreFromDisk();
  const store = getMemoryStore();
  const org = store.organizations.get(input.organizationId);
  // Resolve best published listing for this partner if not explicitly provided
  const explicitListing = input.listingId ? store.listings.get(input.listingId) : null;
  const orgListing =
    explicitListing ??
    Array.from(store.listings.values()).find(
      (l) => l.organizationId === input.organizationId && l.status === 'published'
    ) ??
    Array.from(store.listings.values()).find((l) => l.status === 'published');

  const stored: StoredSponsoredCampaign = {
    id: crypto.randomUUID(),
    organizationId: input.organizationId,
    organizationName: org?.displayName ?? input.organizationId,
    listingId: orgListing?.id ?? '',
    listingSlug: orgListing?.slug ?? '',
    name: input.name,
    status: 'active',
    slotKey: input.slotKey,
    targetCityCode: input.targetCityCode,
    targetCategoryKey: input.targetCategoryKey ?? orgListing?.categoryKey ?? null,
    bidCpcUsd,
    budgetUsd: input.budgetUsd,
    spentUsd: 0,
    impressionsCount: 0,
    clicksCount: 0,
    maxImpressions: input.maxImpressions ?? null,
    dailyFrequencyCap,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    createdAt: new Date().toISOString()
  };
  store.sponsoredCampaigns.set(stored.id, stored);
  persistMemoryStoreToDisk();
  return enrichCampaignItem(stored);
}

export async function updateCampaignStatus(
  actor: RepositoryActor,
  campaignId: string,
  status: CampaignItem['status']
): Promise<{ id: string; status: CampaignItem['status'] }> {
  if (resolveExecutionMode() === 'postgres') {
    await withRlsSession(actor, async (tx) => {
      await tx`update public.campaigns set status = ${status} where id = ${campaignId}::uuid`;
    });
    return { id: campaignId, status };
  }
  syncMemoryStoreFromDisk();
  const store = getMemoryStore();
  const found = store.sponsoredCampaigns.get(campaignId);
  if (found) {
    found.status = status;
    persistMemoryStoreToDisk();
  }
  return { id: campaignId, status };
}

export async function listSubscriptions(actor: RepositoryActor): Promise<SubscriptionItem[]> {
  if (resolveExecutionMode() === 'postgres') {
    return withRlsSession(actor, async (tx) => {
      const rows = await tx<
        Array<{
          id: string;
          organization_id: string;
          organization_name: string;
          tier: PlanTier;
          status: SubscriptionItem['status'];
          period_start: Date | string;
          period_end: Date | string;
          external_invoice_ref: string | null;
          created_at: Date;
        }>
      >`
        select s.id, s.organization_id, o.display_name as organization_name,
               p.tier::text as tier, s.status, s.period_start, s.period_end,
               s.external_invoice_ref, s.created_at
        from public.subscriptions s
        join public.organizations o on o.id = s.organization_id
        join public.plans p on p.id = s.plan_id
        order by s.created_at desc
      `;
      const d = (v: Date | string) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10));
      return rows.map((r) => ({
        id: r.id,
        organizationId: r.organization_id,
        organizationName: r.organization_name,
        tier: r.tier,
        status: r.status,
        periodStart: d(r.period_start),
        periodEnd: d(r.period_end),
        externalInvoiceRef: r.external_invoice_ref,
        createdAt: r.created_at.toISOString()
      }));
    });
  }
  syncMemoryStoreFromDisk();
  const store = getMemoryStore();
  const base = getCommercialMemory().subscriptions;
  const seenIds = new Set<string>(base.map((s) => s.id));
  const seenRefs = new Set<string>(
    base.map((s) => s.externalInvoiceRef).filter((v): v is string => Boolean(v))
  );

  const syncedFromPartnerReqs: SubscriptionItem[] = [];
  for (const ps of store.partnerSubscriptions.values()) {
    if (ps.status !== 'active') continue;
    if (seenIds.has(ps.id) || seenRefs.has(ps.referenceCode)) continue;
    const org = ps.organizationId ? store.organizations.get(ps.organizationId) : undefined;
    const startIso = (ps.activatedAt ?? ps.createdAt).slice(0, 10);
    const endIso = ps.expiresAt
      ? ps.expiresAt.slice(0, 10)
      : new Date(Date.parse(ps.activatedAt ?? ps.createdAt) + 30 * 86400 * 1000).toISOString().slice(0, 10);
    syncedFromPartnerReqs.push({
      id: ps.id,
      organizationId: ps.organizationId ?? ps.id,
      organizationName: org?.displayName || ps.companyName || ps.contactName,
      tier: ps.planCode,
      status: 'active',
      periodStart: startIso,
      periodEnd: endIso,
      externalInvoiceRef: ps.referenceCode,
      createdAt: ps.activatedAt ?? ps.createdAt
    });
  }

  return [...syncedFromPartnerReqs, ...base].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
  );
}

export async function createSubscription(
  actor: RepositoryActor,
  input: {
    organizationId: string;
    tier: PlanTier;
    periodStart: string;
    periodEnd: string;
    externalInvoiceRef?: string | null;
  }
): Promise<SubscriptionItem> {
  if (resolveExecutionMode() === 'postgres') {
    return withRlsSession(actor, async (tx) => {
      const plans = await tx<Array<{ id: string }>>`
        select id from public.plans where tier::text = ${input.tier} limit 1
      `;
      let planId = plans[0]?.id;
      if (!planId) {
        const planMeta = AFROLINK_PLANS.find((p) => p.tier === input.tier) ?? AFROLINK_PLANS[0]!;
        const ins = await tx<Array<{ id: string }>>`
          insert into public.plans (tier, name, included_monthly_credits, catalog_price_usd, is_active)
          values (${input.tier}::public.plan_tier, ${planMeta.name}, ${planMeta.includedMonthlyCredits}, ${planMeta.monthlyUsd}, true)
          returning id
        `;
        planId = ins[0]!.id;
      }
      const inserted = await tx<Array<{ id: string; created_at: Date }>>`
        insert into public.subscriptions (organization_id, plan_id, period_start, period_end, status, external_invoice_ref)
        values (${input.organizationId}::uuid, ${planId}::uuid, ${input.periodStart}::date, ${input.periodEnd}::date, 'active', ${input.externalInvoiceRef ?? null})
        returning id, created_at
      `;
      const orgs = await tx<Array<{ display_name: string }>>`
        select display_name from public.organizations where id = ${input.organizationId}::uuid limit 1
      `;
      return {
        id: inserted[0]!.id,
        organizationId: input.organizationId,
        organizationName: orgs[0]?.display_name ?? input.organizationId,
        tier: input.tier,
        status: 'active',
        periodStart: input.periodStart,
        periodEnd: input.periodEnd,
        externalInvoiceRef: input.externalInvoiceRef ?? null,
        createdAt: inserted[0]!.created_at.toISOString()
      };
    });
  }

  syncMemoryStoreFromDisk();
  const store = getMemoryStore();
  const org = store.organizations.get(input.organizationId);
  const nowIso = new Date().toISOString();
  const subId = crypto.randomUUID();
  const refCode = input.externalInvoiceRef?.trim() || `ADM-${subId.slice(0, 8).toUpperCase()}`;
  const sub: SubscriptionItem = {
    id: subId,
    organizationId: input.organizationId,
    organizationName: org?.displayName ?? input.organizationId,
    tier: input.tier,
    status: 'active',
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    externalInvoiceRef: refCode,
    createdAt: nowIso
  };
  getCommercialMemory().subscriptions.unshift(sub);
  // Also persist into shared partnerSubscriptions so Partner Billing & restarts stay 100% synced
  store.partnerSubscriptions.set(subId, {
    id: subId,
    referenceCode: refCode,
    organizationId: input.organizationId,
    planCode: input.tier,
    status: 'active',
    companyName: org?.displayName ?? input.organizationId,
    contactName: org?.displayName ?? 'Partner',
    phoneOrWechat: '',
    email: '',
    cityCode: 'guangzhou',
    creditsGranted: AFROLINK_PLANS.find((p) => p.tier === input.tier)?.includedMonthlyCredits ?? 0,
    notes: 'Activated manually by Admin',
    paymentMethod: input.tier === 'starter' ? 'free' : 'bank_transfer',
    paymentProofUrl: null,
    adminEmailTo: 'admin@afrolink.app',
    adminEmailStatus: 'sent',
    activatedAt: `${input.periodStart}T00:00:00.000Z`,
    expiresAt: `${input.periodEnd}T23:59:59.000Z`,
    createdAt: nowIso,
    updatedAt: nowIso
  });
  persistMemoryStoreToDisk();
  return sub;
}
