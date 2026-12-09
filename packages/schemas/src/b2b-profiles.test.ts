import { describe, expect, it } from 'vitest';
import {
  directBookingRequestSchema,
  freightProfileSchema,
  interpreterProfileSchema,
  sourcingProfileSchema
} from './catalog';
import { partnerListingUpdateSchema } from './admin';

describe('B2B Verticals Zod Security & Schema Hardening (Phase 5)', () => {
  it('accepts valid multi-currency freight profile with product tariff grid & Africa offices', () => {
    const parsed = freightProfileSchema.safeParse({
      modes: ['air_cargo', 'express', 'sea_lcl'],
      currency: 'XAF',
      ddpAvailable: true,
      freeStorageDays: 14,
      minWeightKg: 1,
      minVolumeCbm: 0.1,
      docFeeUsd: 0,
      warehouseCity: 'Guangzhou (Baiyun)',
      corridors: [
        {
          countryCode: 'CG',
          countryNameFr: 'Congo-Brazzaville',
          countryNameEn: 'Congo-Brazzaville',
          portOrHub: 'Brazzaville & Pointe-Noire',
          seaUsdPerCbm: 365,
          airUsdPerKg: 17.5,
          seaTransitDays: '45–60j',
          airTransitDays: '10–14j',
          frequencyFr: 'Hebdomadaire',
          frequencyEn: 'Weekly',
          directRoute: true
        }
      ],
      tariffGrid: [
        {
          id: 'kr-1',
          productCategoryFr: 'Colis ordinaires',
          productCategoryEn: 'Standard parcels',
          mode: 'air_cargo',
          unit: 'kg',
          price: 10500,
          currency: 'XAF',
          transitDays: '10–14 jours'
        }
      ],
      africaOffices: [
        {
          city: 'Brazzaville',
          address: '01 bis rue Becket, Mfilou',
          phone: '+242 06 684 05 50'
        }
      ]
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects unknown injected keys on strict B2B profiles (mass-assignment guard)', () => {
    const badFreight = freightProfileSchema.safeParse({
      modes: ['air_cargo'],
      warehouseCity: 'Guangzhou',
      isAdminOverride: true
    });
    expect(badFreight.success).toBe(false);

    const badSourcing = sourcingProfileSchema.safeParse({
      sectors: ['Mobilier'],
      citiesCovered: ['Foshan'],
      __injected: 'xss'
    });
    expect(badSourcing.success).toBe(false);

    const badInterpreter = interpreterProfileSchema.safeParse({
      languagePairs: ['FR ↔ 中文'],
      dailyRateCny: 650,
      baseCity: 'Guangzhou',
      citiesCovered: ['Guangzhou'],
      unauthorizedField: 123
    });
    expect(badInterpreter.success).toBe(false);
  });

  it('enforces currency enum, positive tariff prices, and array max caps', () => {
    const badCurrency = freightProfileSchema.safeParse({
      modes: ['air_cargo'],
      currency: 'BTC',
      warehouseCity: 'Guangzhou'
    });
    expect(badCurrency.success).toBe(false);

    const oversizedTariffs = Array.from({ length: 45 }, (_, i) => ({
      id: `t-${i}`,
      productCategoryFr: 'Produit',
      productCategoryEn: 'Product',
      mode: 'air_cargo',
      unit: 'kg',
      price: 10,
      currency: 'USD',
      transitDays: '7j'
    }));
    const overCap = freightProfileSchema.safeParse({
      modes: ['air_cargo'],
      warehouseCity: 'Guangzhou',
      tariffGrid: oversizedTariffs
    });
    expect(overCap.success).toBe(false);
  });

  it('validates direct B2B booking requests and rejects malformed payloads', () => {
    const okFreight = directBookingRequestSchema.safeParse({
      bookingType: 'freight',
      listingSlug: 'krichda-services-guangzhou-congo',
      guestName: 'Jean Mabiala',
      phoneOrWhatsapp: '+242066001122',
      destinationCountry: 'Congo-Brazzaville',
      shippingMode: 'express',
      volumeOrWeight: '3 kg',
      goodsType: 'Téléphone'
    });
    expect(okFreight.success).toBe(true);

    const okSourcing = directBookingRequestSchema.safeParse({
      bookingType: 'sourcing',
      listingSlug: 'guangzhou-textile-qc-bureau',
      guestName: 'Aminata Diop',
      phoneOrWhatsapp: '+221771234567',
      productCategory: 'Prêt-à-porter & Mode',
      serviceType: 'qc_inspection',
      estimatedBudgetUsd: 6000
    });
    expect(okSourcing.success).toBe(true);

    const okInterp = directBookingRequestSchema.safeParse({
      bookingType: 'interpreter',
      listingSlug: 'amina-lingua-pazhou-interpreters',
      guestName: 'Koffi Mensah',
      phoneOrWhatsapp: '+2250700112233',
      missionType: 'canton_fair',
      targetCity: 'Guangzhou',
      startDate: '2026-12-20',
      days: 3,
      languagePair: 'FR ↔ 中文'
    });
    expect(okInterp.success).toBe(true);

    const badInterpDays = directBookingRequestSchema.safeParse({
      bookingType: 'interpreter',
      listingSlug: 'amina-lingua-pazhou-interpreters',
      guestName: 'Koffi',
      phoneOrWhatsapp: '+2250700112233',
      missionType: 'canton_fair',
      targetCity: 'Guangzhou',
      startDate: '2026-12-20',
      days: 99,
      languagePair: 'FR ↔ 中文'
    });
    expect(badInterpDays.success).toBe(false);
  });

  it('validates partner self-service listing updates with profile & portfolio URLs', () => {
    const valid = partnerListingUpdateSchema.safeParse({
      listingId: '33333333-3333-4333-8333-333333333301',
      commonName: 'Sahel Pearl Cargo',
      servicesTagsFr: ['Fret Maritime', 'DDP'],
      mediaUrls: ['https://images.pexels.com/photos/29690177/pexels-photo-29690177.jpeg']
    });
    expect(valid.success).toBe(true);

    const badUrl = partnerListingUpdateSchema.safeParse({
      listingId: '33333333-3333-4333-8333-333333333301',
      mediaUrls: ['not-a-valid-url']
    });
    expect(badUrl.success).toBe(false);
  });
});
