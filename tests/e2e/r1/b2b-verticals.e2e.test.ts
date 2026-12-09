import { describe, expect, it } from 'vitest';
import type {
  FreightProfile,
  InterpreterProfile,
  ListingPublicSummary,
  SourcingProfile
} from '@afrolink/schemas';
import { createE2EClient } from '../helpers/driver';
import { expectJsonStatus } from '../helpers/assertions';

interface B2BListingDetail extends ListingPublicSummary {
  freightProfile?: FreightProfile | null;
  sourcingProfile?: SourcingProfile | null;
  interpreterProfile?: InterpreterProfile | null;
  contacts?: Array<{ channel: string; displayValue: string; isVerified: boolean }>;
}

describe('Phase 5 E2E — B2B Verticals (Freight, Sourcing, Interpreters & Direct Inquiries)', () => {
  it('lists all 5 Freight forwarders (including Krichda Services XAF & ISA Logistics USD), 3 Sourcing desks, and 3 Interpreters', async () => {
    const client = createE2EClient();

    const freightRes = await client.webRequest<{ items: ListingPublicSummary[] }>(
      'GET',
      '/api/v1/catalog/listings?category=freight&locale=fr&limit=20'
    );
    const freightData = expectJsonStatus<{ items: ListingPublicSummary[] }>(freightRes, 200);
    expect(freightData.items.length).toBeGreaterThanOrEqual(5);

    const krichda = freightData.items.find((i) => i.slug === 'krichda-services-guangzhou-congo');
    const isa = freightData.items.find((i) => i.slug === 'isa-logistics-guangzhou-rdc');
    expect(krichda?.freightSummary?.currency).toBe('XAF');
    expect(krichda?.freightSummary?.corridorCountries).toContain('CG');
    expect(krichda?.freightSummary?.startingRateLabel).toContain('FCFA');

    expect(isa?.freightSummary?.currency).toBe('USD');
    expect(isa?.freightSummary?.corridorCountries).toEqual(expect.arrayContaining(['CD', 'CG', 'TG']));
    expect(isa?.freightSummary?.startingRateLabel).toContain('$16');

    const sourcingRes = await client.webRequest<{ items: ListingPublicSummary[] }>(
      'GET',
      '/api/v1/catalog/listings?category=sourcing&locale=fr&limit=20'
    );
    const sourcingData = expectJsonStatus<{ items: ListingPublicSummary[] }>(sourcingRes, 200);
    expect(sourcingData.items.length).toBeGreaterThanOrEqual(3);
    expect(
      sourcingData.items.every((i) => typeof i.sourcingSummary?.commissionPercentMin === 'number')
    ).toBe(true);

    const interpRes = await client.webRequest<{ items: ListingPublicSummary[] }>(
      'GET',
      '/api/v1/catalog/listings?category=interpreters&locale=fr&limit=20'
    );
    const interpData = expectJsonStatus<{ items: ListingPublicSummary[] }>(interpRes, 200);
    expect(interpData.items.length).toBeGreaterThanOrEqual(3);
    expect(
      interpData.items.every((i) => (i.interpreterSummary?.languagePairs?.length ?? 0) > 0)
    ).toBe(true);
  });

  it('serves full structured profiles on detail endpoints for Freight, Sourcing and Interpreters', async () => {
    const client = createE2EClient();

    const krichdaRes = await client.webRequest<{ item: B2BListingDetail }>(
      'GET',
      '/api/v1/catalog/listings/krichda-services-guangzhou-congo?locale=fr'
    );
    const krichdaData = expectJsonStatus<{ item: B2BListingDetail }>(krichdaRes, 200);
    expect(krichdaData.item.freightProfile?.tariffGrid.length).toBeGreaterThanOrEqual(8);
    expect(krichdaData.item.freightProfile?.africaOffices.length).toBeGreaterThanOrEqual(2);

    const isaRes = await client.webRequest<{ item: B2BListingDetail }>(
      'GET',
      '/api/v1/catalog/listings/isa-logistics-guangzhou-rdc?locale=fr'
    );
    const isaData = expectJsonStatus<{ item: B2BListingDetail }>(isaRes, 200);
    expect(isaData.item.freightProfile?.tariffGrid.length).toBeGreaterThanOrEqual(9);
    expect(isaData.item.freightProfile?.africaOffices[0]?.city).toContain('Kinshasa');

    const interpRes = await client.webRequest<{ item: B2BListingDetail }>(
      'GET',
      '/api/v1/catalog/listings/amina-lingua-pazhou-interpreters?locale=fr'
    );
    const interpData = expectJsonStatus<{ item: B2BListingDetail }>(interpRes, 200);
    expect(interpData.item.interpreterProfile?.dailyRateCny).toBeGreaterThan(0);
    expect(interpData.item.interpreterProfile?.outOfCitySupplementCny).toBeGreaterThan(0);
  });

  it('persists direct B2B inquiries via POST /api/v1/bookings and returns reference + direct contacts', async () => {
    const client = createE2EClient();

    const freightBookingRes = await client.webRequest(
      'POST',
      '/api/v1/bookings',
      {
        body: {
          bookingType: 'freight',
          listingSlug: 'krichda-services-guangzhou-congo',
          guestName: 'Ganel Test',
          phoneOrWhatsapp: '+242066001199',
          destinationCountry: 'Congo-Brazzaville',
          shippingMode: 'express',
          volumeOrWeight: '3 kg',
          goodsType: 'Téléphone'
        }
      }
    );
    const freightBooking = expectJsonStatus<{
      ok: boolean;
      referenceCode: string;
      bookingType: string;
      contacts: Array<{ channel: string; displayValue: string }>;
    }>(freightBookingRes, 201);
    expect(freightBooking.ok).toBe(true);
    expect(freightBooking.referenceCode).toMatch(/^BK-/);
    expect(freightBooking.contacts.length).toBeGreaterThan(0);

    const sourcingBookingRes = await client.webRequest('POST', '/api/v1/bookings', {
      body: {
        bookingType: 'sourcing',
        listingSlug: 'guangzhou-textile-qc-bureau',
        guestName: 'Fatou Ndiaye',
        phoneOrWhatsapp: '+221770001122',
        productCategory: 'Prêt-à-porter & Mode',
        serviceType: 'qc_inspection',
        estimatedBudgetUsd: 5000
      }
    });
    const sourcingBooking = expectJsonStatus<{ ok: boolean; referenceCode: string }>(
      sourcingBookingRes,
      201
    );
    expect(sourcingBooking.ok).toBe(true);

    const invalidBookingRes = await client.webRequest('POST', '/api/v1/bookings', {
      body: {
        bookingType: 'interpreter',
        listingSlug: 'amina-lingua-pazhou-interpreters',
        guestName: 'A',
        phoneOrWhatsapp: '12',
        missionType: 'canton_fair',
        targetCity: 'Guangzhou',
        startDate: '2020-01-01',
        days: 50,
        languagePair: 'FR ↔ 中文'
      }
    });
    expect(invalidBookingRes.status).toBe(400);
  });
});
