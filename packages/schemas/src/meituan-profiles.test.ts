import { describe, expect, it } from 'vitest';
import {
  accommodationProfileSchema,
  restaurantProfileSchema
} from './catalog';
import { adminListingCreateSchema, adminListingPatchSchema } from './admin';

describe('Meituan Hotels, Apartments & Restaurants Schemas (Phase 5)', () => {
  it('validates a serviced apartment profile with nightly and monthly units', () => {
    const parsed = accommodationProfileSchema.parse({
      propertyType: 'serviced_apartment',
      foreignGuestRegistration: true,
      checkInTime: '14:00',
      checkOutTime: '12:00',
      startingPriceCny: 360,
      monthlyRateFromCny: 6800,
      depositPolicyFr: 'Caution 500 ¥ remboursable.',
      depositPolicyEn: '500 ¥ refundable deposit.',
      amenities: ['Cuisine Équipée', 'Passeport Étranger OK'],
      units: [
        {
          id: 'studio-1',
          nameFr: 'Studio Exécutif',
          nameEn: 'Executive Studio',
          areaSqm: 42,
          bedConfigFr: '1 grand lit 1,8 m',
          bedConfigEn: '1 King bed 1.8m',
          maxGuests: 2,
          hasWindow: true,
          breakfastIncluded: false,
          freeCancellation: true,
          pricePerNightCny: 360,
          monthlyRateCny: 6800,
          imageUrl: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80'
        }
      ]
    });

    expect(parsed.propertyType).toBe('serviced_apartment');
    expect(parsed.foreignGuestRegistration).toBe(true);
    expect(parsed.units).toHaveLength(1);
    expect(parsed.units[0]!.pricePerNightCny * 3).toBe(1080);
    expect(parsed.units[0]!.monthlyRateCny).toBe(6800);
  });

  it('rejects invalid accommodation prices and malformed unit image URLs', () => {
    const res = accommodationProfileSchema.safeParse({
      propertyType: 'hotel',
      foreignGuestRegistration: true,
      startingPriceCny: -100,
      depositPolicyFr: 'ok',
      depositPolicyEn: 'ok',
      units: [
        {
          id: 'bad-unit',
          nameFr: 'Bad',
          nameEn: 'Bad',
          areaSqm: 0,
          bedConfigFr: 'King',
          bedConfigEn: 'King',
          maxGuests: 2,
          pricePerNightCny: 0,
          imageUrl: 'not-a-url'
        }
      ]
    });
    expect(res.success).toBe(false);
  });

  it('validates a Meituan Food restaurant profile with bilingual + Chinese dish names', () => {
    const parsed = restaurantProfileSchema.parse({
      cuisineTags: ['Grillades', 'Halal', 'Ouest-Africain'],
      halalCertified: true,
      avgSpendCny: 75,
      privateRoomAvailable: true,
      deliveryAvailable: true,
      seatingCapacity: 65,
      dishes: [
        {
          id: 'dish-1',
          nameFr: 'Poisson Braisé & Attiéké',
          nameEn: 'Charcoal Grilled Fish & Attieke',
          nameZh: '炭烤全鱼配木薯粉',
          category: 'grill',
          priceCny: 88,
          isSignature: true,
          imageUrl: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1200&q=80'
        },
        {
          id: 'dish-2',
          nameFr: 'Plateau Groupe (6 pers.)',
          nameEn: 'Group Platter (6 pax)',
          nameZh: '六人炭烤拼盘套餐',
          category: 'set_menu',
          priceCny: 368,
          isSignature: true,
          servesCount: 6,
          imageUrl: 'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?auto=format&fit=crop&w=1200&q=80'
        }
      ]
    });

    expect(parsed.halalCertified).toBe(true);
    expect(parsed.privateRoomAvailable).toBe(true);
    expect(parsed.dishes).toHaveLength(2);
    expect(parsed.dishes[0]!.nameZh).toBe('炭烤全鱼配木薯粉');
  });

  it('accepts accommodationProfile and restaurantProfile in Admin CRUD schemas', () => {
    const patchHotel = adminListingPatchSchema.safeParse({
      categoryKey: 'hotels',
      accommodationProfile: {
        propertyType: 'hotel',
        foreignGuestRegistration: true,
        checkInTime: '14:00',
        checkOutTime: '12:00',
        startingPriceCny: 240,
        depositPolicyFr: 'Caution 200 ¥.',
        depositPolicyEn: '200 ¥ deposit.',
        amenities: ['Navette Showrooms'],
        units: []
      }
    });
    expect(patchHotel.success).toBe(true);

    const createResto = adminListingCreateSchema.safeParse({
      slug: 'test-halal-table-guangzhou',
      officialName: 'Guangzhou Test Halal Table',
      categoryKey: 'restaurants',
      cityCode: 'guangzhou',
      addressZh: '广州市越秀区环市中路100号',
      coordinatesWgs84: { lat: 23.146, lng: 113.279 },
      restaurantProfile: {
        cuisineTags: ['Halal'],
        halalCertified: true,
        avgSpendCny: 68,
        privateRoomAvailable: true,
        deliveryAvailable: true,
        dishes: []
      },
      translations: {
        fr: {
          title: 'Table Test Halal',
          summary: 'Cuisine halal au cœur de Xiaobei.',
          description: 'Cuisine halal au cœur de Xiaobei, Guangzhou.',
          addressTranslated: '100 Huanshi Middle Road, Yuexiu, Guangzhou'
        }
      }
    });
    expect(createResto.success).toBe(true);
  });

  it('blocks XSS protocols, HTTP cleartext, SSRF private IPs and extra unknown keys (security hardening)', () => {
    const xssUnit = accommodationProfileSchema.safeParse({
      propertyType: 'hotel',
      foreignGuestRegistration: true,
      startingPriceCny: 280,
      depositPolicyFr: 'ok',
      depositPolicyEn: 'ok',
      units: [
        {
          id: 'xss',
          nameFr: 'Room',
          nameEn: 'Room',
          areaSqm: 25,
          bedConfigFr: 'King',
          bedConfigEn: 'King',
          maxGuests: 2,
          pricePerNightCny: 280,
          imageUrl: 'javascript:alert(1)'
        }
      ]
    });
    expect(xssUnit.success).toBe(false);

    const ssrfDish = restaurantProfileSchema.safeParse({
      halalCertified: true,
      avgSpendCny: 65,
      dishes: [
        {
          id: 'ssrf',
          nameFr: 'Plat',
          nameEn: 'Dish',
          nameZh: '菜',
          category: 'signature',
          priceCny: 50,
          imageUrl: 'https://169.254.169.254/latest/meta-data/'
        }
      ]
    });
    expect(ssrfDish.success).toBe(false);

    const extraKey = restaurantProfileSchema.safeParse({
      halalCertified: true,
      avgSpendCny: 65,
      injectedField: 'evil'
    });
    expect(extraKey.success).toBe(false);
  });
});
