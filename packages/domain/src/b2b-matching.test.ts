import { describe, expect, it } from 'vitest';
import {
  computeAssignmentSlaWindow,
  computePartnerBehavioralScore,
  estimateFreightQuote,
  estimateInterpreterCost,
  estimateSourcingCost,
  rankB2BProviders,
  type B2BProviderCandidate
} from './b2b-matching';
import type { FreightProfile, InterpreterProfile, SourcingProfile } from '@afrolink/schemas';

const sampleFreightA: FreightProfile = {
  modes: ['sea_lcl', 'air_cargo'],
  currency: 'USD',
  ddpAvailable: true,
  freeStorageDays: 15,
  minWeightKg: 5,
  minVolumeCbm: 0.5,
  docFeeUsd: 35,
  warehouseCity: 'Guangzhou',
  acceptedGoods: ['Textile', 'Electronics'],
  restrictedGoods: ['Liquids'],
  tariffGrid: [],
  africaOffices: [],
  corridors: [
    {
      countryCode: 'SN',
      countryNameFr: 'Sénégal',
      countryNameEn: 'Senegal',
      portOrHub: 'Dakar',
      seaUsdPerCbm: 230,
      airUsdPerKg: 10.5,
      seaTransitDays: '35–42j',
      airTransitDays: '6–9j',
      frequencyFr: 'Hebdomadaire',
      frequencyEn: 'Weekly',
      directRoute: true
    }
  ]
};

const sampleFreightB: FreightProfile = {
  ...sampleFreightA,
  ddpAvailable: false,
  corridors: [
    {
      countryCode: 'CI',
      countryNameFr: "Côte d'Ivoire",
      countryNameEn: "Côte d'Ivoire",
      portOrHub: 'Abidjan',
      seaUsdPerCbm: 245,
      airUsdPerKg: 11.5,
      seaTransitDays: '36–44j',
      airTransitDays: '7–10j',
      frequencyFr: 'Hebdomadaire',
      frequencyEn: 'Weekly',
      directRoute: true
    }
  ]
};

describe('B2B WSM-HC Matching Algorithm', () => {
  it('hard-filters freight forwarders by destination corridor and DDP', () => {
    const candidates: B2BProviderCandidate[] = [
      {
        id: '1',
        slug: 'forwarder-a',
        cityCode: 'guangzhou',
        trustLevel: 'identity_checked',
        averageScore: 4.8,
        reviewCount: 12,
        freightProfile: sampleFreightA
      },
      {
        id: '2',
        slug: 'forwarder-b',
        cityCode: 'guangzhou',
        trustLevel: 'performance_observed',
        averageScore: 4.9,
        reviewCount: 20,
        freightProfile: sampleFreightB
      }
    ];

    const ranked = rankB2BProviders(candidates, {
      vertical: 'freight',
      destinationCountryCode: 'SN',
      freightMode: 'sea_lcl',
      ddpRequired: true
    });

    expect(ranked).toHaveLength(1);
    expect(ranked[0]?.provider.slug).toBe('forwarder-a');
    expect(ranked[0]?.score).toBeGreaterThan(75);
  });

  it('never inflates trust score for sponsored placements', () => {
    const base: Omit<B2BProviderCandidate, 'id' | 'slug' | 'isSponsoredPlacement'> = {
      cityCode: 'guangzhou',
      trustLevel: 'claimed',
      averageScore: 4.5,
      reviewCount: 5,
      freightProfile: sampleFreightA
    };

    const ranked = rankB2BProviders(
      [
        { ...base, id: '1', slug: 'organic', isSponsoredPlacement: false },
        { ...base, id: '2', slug: 'sponsored', isSponsoredPlacement: true }
      ],
      { vertical: 'freight', destinationCountryCode: 'SN' }
    );

    expect(ranked).toHaveLength(2);
    expect(ranked[0]?.breakdown.trust).toBe(ranked[1]?.breakdown.trust);
    expect(ranked[0]?.score).toBe(ranked[1]?.score);
  });
});

describe('Deterministic B2B Estimators', () => {
  it('applies IATA volumetric weight (L*W*H/6000) for air cargo when larger than actual kg', () => {
    const result = estimateFreightQuote({
      corridor: sampleFreightA.corridors[0]!,
      mode: 'air_cargo',
      weightKg: 10,
      dimensionsCm: { length: 60, width: 50, height: 40 }, // 120000 / 6000 = 20 kg
      docFeeUsd: 35
    });

    expect(result.volumetricApplied).toBe(true);
    expect(result.billableUnits).toBe(20);
    expect(result.unitLabel).toBe('kg');
    expect(result.estimatedTotalUsd).toBe(20 * 10.5 + 35);
  });

  it('enforces minimum CBM for sea LCL shipments', () => {
    const result = estimateFreightQuote({
      corridor: sampleFreightA.corridors[0]!,
      mode: 'sea_lcl',
      volumeCbm: 0.2,
      minVolumeCbm: 0.5,
      docFeeUsd: 35
    });

    expect(result.billableUnits).toBe(0.5);
    expect(result.unitLabel).toBe('CBM');
    expect(result.estimatedTotalUsd).toBe(0.5 * 230 + 35);
  });

  it('estimates sourcing commission + QC inspection fee accurately', () => {
    const profile: SourcingProfile = {
      sectors: ['furniture'],
      citiesCovered: ['Foshan', 'Guangzhou'],
      minOrderUsd: 3000,
      commissionPercentMin: 3,
      commissionPercentMax: 5,
      qcInspectionFeeCny: 900,
      containerLoadingFeeCny: 600,
      factoryAuditAvailable: true,
      sampleConsolidationAvailable: true,
      services: []
    };

    const est = estimateSourcingCost({
      profile,
      orderValueUsd: 10_000,
      includeQcInspection: true,
      includeContainerLoading: false,
      cnyPerUsd: 7.2
    });

    expect(est.commissionMinUsd).toBe(300);
    expect(est.commissionMaxUsd).toBe(500);
    expect(est.qcFeeCny).toBe(900);
    expect(est.estimatedTotalMinUsd).toBe(300 + Math.round(900 / 7.2));
  });

  it('estimates interpreter day rate + out-of-city supplement accurately', () => {
    const profile: InterpreterProfile = {
      languagePairs: ['FR ↔ 中文', 'EN ↔ 中文'],
      dailyRateCny: 650,
      outOfCitySupplementCny: 200,
      baseCity: 'Guangzhou',
      citiesCovered: ['Guangzhou', 'Foshan', 'Shenzhen'],
      specialties: ['Canton Fair', 'Textile'],
      yearsExperience: 6,
      standardHoursPerDay: 8,
      cantonFairExperienced: true,
      missions: [
        {
          id: 'm1',
          key: 'factory_visit',
          nameFr: 'Visite usine',
          nameEn: 'Factory visit',
          rateCny: 750,
          hoursIncluded: 8
        }
      ]
    };

    const est = estimateInterpreterCost({
      profile,
      days: 3,
      targetCity: 'Foshan',
      missionKey: 'factory_visit',
      cnyPerUsd: 7.2
    });

    expect(est.outOfCityApplied).toBe(true);
    expect(est.dailyRateCny).toBe(750);
    expect(est.outOfCitySupplementTotalCny).toBe(600);
    expect(est.totalCny).toBe(750 * 3 + 600);
  });

  it('computes behavioral reactivity + 14-day KYB cold-start boost accurately', () => {
    const nowMs = Date.UTC(2026, 11, 25, 12, 0, 0);
    const fastNewPartner = computePartnerBehavioralScore({
      medianChatReplyMinutes: 10,
      acceptanceRate30d: 0.9,
      acceptedLeads30d: 2,
      kybApprovedAt: new Date(nowMs - 3 * 24 * 3600 * 1000).toISOString(),
      nowMs
    });
    expect(fastNewPartner.chatReactivityPoints).toBe(15);
    expect(fastNewPartner.acceptanceRatePoints).toBe(9);
    expect(fastNewPartner.coldStartBonusPoints).toBe(8);
    expect(fastNewPartner.isColdStartBoosted).toBe(true);

    const slowOldPartner = computePartnerBehavioralScore({
      medianChatReplyMinutes: 600,
      acceptanceRate30d: 0.2,
      acceptedLeads30d: 12,
      kybApprovedAt: new Date(nowMs - 40 * 24 * 3600 * 1000).toISOString(),
      nowMs
    });
    expect(slowOldPartner.chatReactivityPoints).toBe(4);
    expect(slowOldPartner.coldStartBonusPoints).toBe(0);
    expect(fastNewPartner.totalBehavioralPoints).toBeGreaterThan(slowOldPartner.totalBehavioralPoints);
  });

  it('assigns 2h SLA window to 0-credit partners and 4h to funded partners', () => {
    const baseMs = Date.UTC(2026, 11, 25, 10, 0, 0);
    const zeroCredit = computeAssignmentSlaWindow({
      walletBalance: 0,
      creditCost: 1,
      offeredAtMs: baseMs
    });
    const funded = computeAssignmentSlaWindow({
      walletBalance: 5,
      creditCost: 1,
      offeredAtMs: baseMs
    });
    expect(zeroCredit.ttlHours).toBe(2);
    expect(zeroCredit.requiresTopUp).toBe(true);
    expect(zeroCredit.expiresAtIso).toBe('2026-12-25T12:00:00.000Z');
    expect(funded.ttlHours).toBe(4);
    expect(funded.requiresTopUp).toBe(false);
    expect(funded.expiresAtIso).toBe('2026-12-25T14:00:00.000Z');
  });
});
