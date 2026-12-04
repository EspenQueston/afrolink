import crypto from 'node:crypto';
import {
  getMemoryStore,
  resolveExecutionMode,
  withRlsSession,
  type RepositoryActor
} from '@afrolink/database';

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
    highlights: ['Fiche publique revendiquée', 'Mise à jour horaires & contacts', 'Badge claimed']
  },
  {
    tier: 'verified',
    name: 'Verified',
    monthlyUsd: 79,
    includedMonthlyCredits: 15,
    highlights: ['Dossier KYB prioritaire', 'Accès aux demandes qualifiées', '15 crédits / mois']
  },
  {
    tier: 'growth',
    name: 'Growth',
    monthlyUsd: 199,
    includedMonthlyCredits: 45,
    highlights: ['45 crédits / mois', '1 placement sponsorisé mensuel', 'Rapport ROI détaillé']
  },
  {
    tier: 'business',
    name: 'Business',
    monthlyUsd: 399,
    includedMonthlyCredits: 120,
    highlights: ['120 crédits / mois', 'Multi-fiches Guangzhou & Foshan', 'Account manager dédié']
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
  status: 'draft' | 'active' | 'paused' | 'ended';
  budgetUsd: number;
  startsAt: string;
  endsAt: string;
  slotKey: string;
  targetCityCode: 'guangzhou' | 'foshan';
  listingId: string | null;
  impressionsCount: number;
  maxImpressions: number | null;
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
  campaigns: CampaignItem[];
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
    const listings = Array.from(store.listings.values());
    const sponsoredListing = listings.find((l) => l.isSponsoredPlacement) ?? listings[0];
    const now = new Date();
    const start = now.toISOString().slice(0, 10);
    const end = new Date(now.getTime() + 30 * 86400 * 1000).toISOString().slice(0, 10);

    g[GLOBAL_KEY] = {
      campaigns: firstOrg
        ? [
            {
              id: 'cmp-pilot-foshan-01',
              organizationId: firstOrg.id,
              organizationName: firstOrg.displayName,
              name: 'Mise en avant Canton Fair — Corridor GZ/FS',
              status: 'active',
              budgetUsd: 450,
              startsAt: now.toISOString(),
              endsAt: new Date(now.getTime() + 30 * 86400 * 1000).toISOString(),
              slotKey: 'search_top_card',
              targetCityCode: 'foshan',
              listingId: sponsoredListing?.id ?? null,
              impressionsCount: 1420,
              maxImpressions: 10000
            }
          ]
        : [],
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
          target_city_code: 'guangzhou' | 'foshan' | null;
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
      return rows.map((r) => ({
        id: r.id,
        organizationId: r.organization_id,
        organizationName: r.organization_name,
        name: r.name,
        status: r.status,
        budgetUsd: Number(r.budget_usd) || 0,
        startsAt: r.starts_at.toISOString(),
        endsAt: r.ends_at.toISOString(),
        slotKey: r.slot_key ?? 'search_top_card',
        targetCityCode: r.target_city_code ?? 'guangzhou',
        listingId: r.listing_id,
        impressionsCount: r.impressions_count ?? 0,
        maxImpressions: r.max_impressions
      }));
    });
  }
  return getCommercialMemory().campaigns;
}

export async function createCampaign(
  actor: RepositoryActor,
  input: {
    organizationId: string;
    name: string;
    budgetUsd: number;
    startsAt: string;
    endsAt: string;
    slotKey: string;
    targetCityCode: 'guangzhou' | 'foshan';
    listingId?: string | null;
    maxImpressions?: number | null;
  }
): Promise<CampaignItem> {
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
          values (${id}::uuid, ${input.listingId}::uuid, ${input.slotKey}, ${input.targetCityCode}, ${input.maxImpressions ?? null})
        `;
      }
      const orgs = await tx<Array<{ display_name: string }>>`
        select display_name from public.organizations where id = ${input.organizationId}::uuid limit 1
      `;
      return {
        id,
        organizationId: input.organizationId,
        organizationName: orgs[0]?.display_name ?? input.organizationId,
        name: input.name,
        status: 'active',
        budgetUsd: input.budgetUsd,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        slotKey: input.slotKey,
        targetCityCode: input.targetCityCode,
        listingId: input.listingId ?? null,
        impressionsCount: 0,
        maxImpressions: input.maxImpressions ?? null
      };
    });
  }

  const store = getMemoryStore();
  const org = store.organizations.get(input.organizationId);
  const item: CampaignItem = {
    id: crypto.randomUUID(),
    organizationId: input.organizationId,
    organizationName: org?.displayName ?? input.organizationId,
    name: input.name,
    status: 'active',
    budgetUsd: input.budgetUsd,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    slotKey: input.slotKey,
    targetCityCode: input.targetCityCode,
    listingId: input.listingId ?? null,
    impressionsCount: 0,
    maxImpressions: input.maxImpressions ?? null
  };
  getCommercialMemory().campaigns.unshift(item);
  return item;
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
  const found = getCommercialMemory().campaigns.find((c) => c.id === campaignId);
  if (found) found.status = status;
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
  return getCommercialMemory().subscriptions;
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

  const store = getMemoryStore();
  const org = store.organizations.get(input.organizationId);
  const sub: SubscriptionItem = {
    id: crypto.randomUUID(),
    organizationId: input.organizationId,
    organizationName: org?.displayName ?? input.organizationId,
    tier: input.tier,
    status: 'active',
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    externalInvoiceRef: input.externalInvoiceRef ?? null,
    createdAt: new Date().toISOString()
  };
  getCommercialMemory().subscriptions.unshift(sub);
  return sub;
}
