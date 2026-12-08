'use client';

import React from 'react';
import type {
  AccommodationProfile,
  AccommodationUnit,
  RestaurantDish,
  RestaurantProfile
} from '@afrolink/schemas';

const DEFAULT_HOTEL_IMAGE =
  'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1200&q=80';
const DEFAULT_DISH_IMAGE =
  'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1200&q=80';

export function createDefaultAccommodationProfile(): AccommodationProfile {
  return {
    propertyType: 'hotel',
    foreignGuestRegistration: true,
    checkInTime: '14:00',
    checkOutTime: '12:00',
    startingPriceCny: 280,
    monthlyRateFromCny: undefined,
    depositPolicyFr: 'Caution remboursable à la réception. Enregistrement passeport étranger sur place.',
    depositPolicyEn: 'Refundable reception deposit. Instant foreign passport registration on site.',
    amenities: ['Wi-Fi Fibre', 'Passeport Étranger OK'],
    units: []
  };
}

export function createDefaultRestaurantProfile(): RestaurantProfile {
  return {
    cuisineTags: ['Ouest-Africain', 'Halal'],
    halalCertified: true,
    avgSpendCny: 70,
    privateRoomAvailable: false,
    deliveryAvailable: true,
    seatingCapacity: 50,
    dishes: []
  };
}

export function AdminHotelProfileEditor({
  value,
  onChange
}: {
  value: AccommodationProfile;
  onChange: (next: AccommodationProfile) => void;
}) {
  const addUnit = () => {
    const nextUnit: AccommodationUnit = {
      id: `unit-${Date.now()}`,
      nameFr: 'Chambre Affaires King',
      nameEn: 'Business King Room',
      areaSqm: 30,
      bedConfigFr: '1 grand lit 1,8 m',
      bedConfigEn: '1 King bed 1.8m',
      maxGuests: 2,
      hasWindow: true,
      breakfastIncluded: true,
      freeCancellation: true,
      pricePerNightCny: value.startingPriceCny || 280,
      imageUrl: DEFAULT_HOTEL_IMAGE
    };
    onChange({ ...value, units: [...value.units, nextUnit] });
  };

  const updateUnit = (idx: number, patch: Partial<AccommodationUnit>) => {
    const units = value.units.map((u, i) => (i === idx ? { ...u, ...patch } : u));
    onChange({ ...value, units });
  };

  const removeUnit = (idx: number) => {
    onChange({ ...value, units: value.units.filter((_, i) => i !== idx) });
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="space-y-1">
          <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Property Type</span>
          <select
            value={value.propertyType}
            onChange={(e) =>
              onChange({
                ...value,
                propertyType: e.target.value as AccommodationProfile['propertyType']
              })
            }
            className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
          >
            <option value="hotel">Business Hotel</option>
            <option value="serviced_apartment">Serviced Apartment</option>
            <option value="residence">Business Residence</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">From Price (¥/night)</span>
          <input
            type="number"
            min={50}
            value={value.startingPriceCny}
            onChange={(e) =>
              onChange({ ...value, startingPriceCny: Math.max(50, Number(e.target.value) || 280) })
            }
            className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-mono text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
          />
        </label>
        <label className="space-y-1">
          <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Monthly Rate (¥, optional)</span>
          <input
            type="number"
            min={0}
            value={value.monthlyRateFromCny ?? ''}
            onChange={(e) => {
              const n = Number(e.target.value);
              onChange({ ...value, monthlyRateFromCny: n > 0 ? n : undefined });
            }}
            placeholder="e.g. 6800"
            className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-mono text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-3 dark:border-[#223D32] dark:bg-[#12271F]">
        <label className="flex items-center gap-2 font-bold text-[#0B1F17] dark:text-white">
          <input
            type="checkbox"
            checked={value.foreignGuestRegistration}
            onChange={(e) => onChange({ ...value, foreignGuestRegistration: e.target.checked })}
            className="h-4 w-4 accent-[#064E3B]"
          />
          <span>Foreign Passport Registration OK (涉外登记)</span>
        </label>
        <label className="flex items-center gap-1.5">
          <span className="font-semibold text-[#5F6E66]">Check-in</span>
          <input
            value={value.checkInTime}
            onChange={(e) => onChange({ ...value, checkInTime: e.target.value })}
            className="w-16 rounded-lg border border-[#E2E7DC] bg-white px-2 py-1 font-mono text-[#0B1F17]"
          />
        </label>
        <label className="flex items-center gap-1.5">
          <span className="font-semibold text-[#5F6E66]">Check-out</span>
          <input
            value={value.checkOutTime}
            onChange={(e) => onChange({ ...value, checkOutTime: e.target.value })}
            className="w-16 rounded-lg border border-[#E2E7DC] bg-white px-2 py-1 font-mono text-[#0B1F17]"
          />
        </label>
      </div>

      <label className="block space-y-1">
        <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Amenities (comma-separated)</span>
        <input
          value={value.amenities.join(', ')}
          onChange={(e) =>
            onChange({
              ...value,
              amenities: e.target.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
            })
          }
          className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
        />
      </label>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-black uppercase tracking-wider text-[#064E3B] dark:text-[#34D399]">
            Rooms / Units ({value.units.length})
          </span>
          <button
            type="button"
            onClick={addUnit}
            className="rounded-full bg-[#064E3B] px-3 py-1 text-[11px] font-extrabold text-white"
          >
            + Add Room / Unit
          </button>
        </div>

        {value.units.map((u, idx) => (
          <div
            key={u.id}
            className="space-y-2 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/50 p-3 dark:border-[#223D32] dark:bg-[#12271F]"
          >
            <div className="grid gap-2 sm:grid-cols-4">
              <input
                value={u.nameFr}
                onChange={(e) => updateUnit(idx, { nameFr: e.target.value })}
                placeholder="Nom FR"
                className="rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1.5 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
              <input
                value={u.nameEn}
                onChange={(e) => updateUnit(idx, { nameEn: e.target.value })}
                placeholder="Name EN"
                className="rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1.5 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
              <input
                type="number"
                value={u.areaSqm}
                onChange={(e) => updateUnit(idx, { areaSqm: Number(e.target.value) || 28 })}
                placeholder="m²"
                className="rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1.5 font-mono text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
              <input
                type="number"
                value={u.pricePerNightCny}
                onChange={(e) => updateUnit(idx, { pricePerNightCny: Number(e.target.value) || 280 })}
                placeholder="¥/night"
                className="rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1.5 font-mono text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-1.5 text-[11px] font-bold">
                  <input
                    type="checkbox"
                    checked={u.breakfastIncluded}
                    onChange={(e) => updateUnit(idx, { breakfastIncluded: e.target.checked })}
                    className="accent-[#064E3B]"
                  />
                  Breakfast
                </label>
                <label className="flex items-center gap-1.5 text-[11px] font-bold">
                  <input
                    type="checkbox"
                    checked={u.freeCancellation}
                    onChange={(e) => updateUnit(idx, { freeCancellation: e.target.checked })}
                    className="accent-[#064E3B]"
                  />
                  Free Cancel
                </label>
              </div>
              <button
                type="button"
                onClick={() => removeUnit(idx)}
                className="text-[11px] font-bold text-red-600 hover:underline"
              >
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminRestaurantProfileEditor({
  value,
  onChange
}: {
  value: RestaurantProfile;
  onChange: (next: RestaurantProfile) => void;
}) {
  const addDish = () => {
    const nextDish: RestaurantDish = {
      id: `dish-${Date.now()}`,
      nameFr: 'Plat Signature',
      nameEn: 'Signature Dish',
      nameZh: '招牌菜',
      category: 'signature',
      priceCny: 68,
      isSignature: true,
      imageUrl: DEFAULT_DISH_IMAGE
    };
    onChange({ ...value, dishes: [...value.dishes, nextDish] });
  };

  const updateDish = (idx: number, patch: Partial<RestaurantDish>) => {
    const dishes = value.dishes.map((d, i) => (i === idx ? { ...d, ...patch } : d));
    onChange({ ...value, dishes });
  };

  const removeDish = (idx: number) => {
    onChange({ ...value, dishes: value.dishes.filter((_, i) => i !== idx) });
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Avg Spend (¥/pers)</span>
          <input
            type="number"
            min={15}
            value={value.avgSpendCny}
            onChange={(e) =>
              onChange({ ...value, avgSpendCny: Math.max(15, Number(e.target.value) || 65) })
            }
            className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-mono text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
          />
        </label>
        <label className="space-y-1">
          <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Cuisine Tags (comma-separated)</span>
          <input
            value={value.cuisineTags.join(', ')}
            onChange={(e) =>
              onChange({
                ...value,
                cuisineTags: e.target.value
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean)
              })
            }
            className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
          />
        </label>
      </div>

      <div className="flex flex-wrap gap-4 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-3 dark:border-[#223D32] dark:bg-[#12271F]">
        <label className="flex items-center gap-2 font-bold text-[#0B1F17] dark:text-white">
          <input
            type="checkbox"
            checked={value.halalCertified}
            onChange={(e) => onChange({ ...value, halalCertified: e.target.checked })}
            className="h-4 w-4 accent-[#064E3B]"
          />
          <span>Halal Certified</span>
        </label>
        <label className="flex items-center gap-2 font-bold text-[#0B1F17] dark:text-white">
          <input
            type="checkbox"
            checked={value.privateRoomAvailable}
            onChange={(e) => onChange({ ...value, privateRoomAvailable: e.target.checked })}
            className="h-4 w-4 accent-[#064E3B]"
          />
          <span>Private B2B Room</span>
        </label>
        <label className="flex items-center gap-2 font-bold text-[#0B1F17] dark:text-white">
          <input
            type="checkbox"
            checked={value.deliveryAvailable}
            onChange={(e) => onChange({ ...value, deliveryAvailable: e.target.checked })}
            className="h-4 w-4 accent-[#064E3B]"
          />
          <span>Delivery Available</span>
        </label>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-black uppercase tracking-wider text-[#064E3B] dark:text-[#34D399]">
            Signature Dishes & Menus ({value.dishes.length})
          </span>
          <button
            type="button"
            onClick={addDish}
            className="rounded-full bg-[#064E3B] px-3 py-1 text-[11px] font-extrabold text-white"
          >
            + Add Dish
          </button>
        </div>

        {value.dishes.map((d, idx) => (
          <div
            key={d.id}
            className="space-y-2 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/50 p-3 dark:border-[#223D32] dark:bg-[#12271F]"
          >
            <div className="grid gap-2 sm:grid-cols-4">
              <input
                value={d.nameFr}
                onChange={(e) => updateDish(idx, { nameFr: e.target.value })}
                placeholder="Nom FR"
                className="rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1.5 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
              <input
                value={d.nameEn}
                onChange={(e) => updateDish(idx, { nameEn: e.target.value })}
                placeholder="Name EN"
                className="rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1.5 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
              <input
                value={d.nameZh}
                onChange={(e) => updateDish(idx, { nameZh: e.target.value })}
                placeholder="中文名"
                className="rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1.5 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
              <input
                type="number"
                value={d.priceCny}
                onChange={(e) => updateDish(idx, { priceCny: Number(e.target.value) || 50 })}
                placeholder="¥"
                className="rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1.5 font-mono text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <select
                  value={d.category}
                  onChange={(e) =>
                    updateDish(idx, { category: e.target.value as RestaurantDish['category'] })
                  }
                  className="rounded-lg border border-[#E2E7DC] bg-white px-2 py-1 text-[11px] font-bold text-[#0B1F17]"
                >
                  <option value="signature">Signature</option>
                  <option value="grill">Grill</option>
                  <option value="set_menu">Group Menu</option>
                  <option value="drink">Drink</option>
                </select>
                <label className="flex items-center gap-1.5 text-[11px] font-bold">
                  <input
                    type="checkbox"
                    checked={d.isSignature}
                    onChange={(e) => updateDish(idx, { isSignature: e.target.checked })}
                    className="accent-[#064E3B]"
                  />
                  TOP badge
                </label>
              </div>
              <button
                type="button"
                onClick={() => removeDish(idx)}
                className="text-[11px] font-bold text-red-600 hover:underline"
              >
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
