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
    checkInTime: '12:00',
    checkOutTime: '14:00',
    startingPriceCny: 280,
    monthlyRateFromCny: undefined,
    depositPolicyFr: 'Caution remboursable à la réception. Enregistrement passeport étranger sur place.',
    depositPolicyEn: 'Refundable reception deposit. Instant foreign passport registration on site.',
    policies: {
      checkInFrom: '12:00',
      checkOutUntil: '14:00',
      allowed: ['Passeport étranger (涉外登记)', 'Consigne cartons', 'WeChat / Alipay'],
      notAllowed: ['Fumer en chambre', 'Animaux'],
      conditionsFr: 'Entrée dès 12h00, sortie jusqu’à 14h00. Annulation gratuite la veille avant 18h.',
      conditionsEn: 'Check-in from 12:00, check-out until 14:00. Free cancellation until 18:00 the day before.'
    },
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
    reservationTimeSlots: ['12:00', '13:00', '14:00', '18:30', '19:30', '20:30', '21:30'],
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

      {/* Hotel Policies & House Rules Editor */}
      <div className="space-y-2.5 rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-3.5 dark:border-[#223D32] dark:bg-[#12271F]">
        <p className="font-black uppercase tracking-wider text-[#064E3B] dark:text-[#34D399]">
          Hotel Policies (Accepted / Not Allowed / Conditions)
        </p>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="text-[11px] font-bold text-[#064E3B] dark:text-[#34D399]">
              ✓ Accepted (comma-separated)
            </span>
            <input
              value={(value.policies?.allowed ?? []).join(', ')}
              onChange={(e) =>
                onChange({
                  ...value,
                  policies: {
                    checkInFrom: value.policies?.checkInFrom ?? value.checkInTime ?? '12:00',
                    checkOutUntil: value.policies?.checkOutUntil ?? value.checkOutTime ?? '14:00',
                    allowed: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                    notAllowed: value.policies?.notAllowed ?? [],
                    conditionsFr: value.policies?.conditionsFr ?? '',
                    conditionsEn: value.policies?.conditionsEn ?? ''
                  }
                })
              }
              placeholder="Passeport étranger, Enfants, Stockage cartons"
              className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">
              ✕ Not Allowed (comma-separated)
            </span>
            <input
              value={(value.policies?.notAllowed ?? []).join(', ')}
              onChange={(e) =>
                onChange({
                  ...value,
                  policies: {
                    checkInFrom: value.policies?.checkInFrom ?? value.checkInTime ?? '12:00',
                    checkOutUntil: value.policies?.checkOutUntil ?? value.checkOutTime ?? '14:00',
                    allowed: value.policies?.allowed ?? [],
                    notAllowed: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                    conditionsFr: value.policies?.conditionsFr ?? '',
                    conditionsEn: value.policies?.conditionsEn ?? ''
                  }
                })
              }
              placeholder="Fumer en chambre, Animaux, Fêtes"
              className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            />
          </label>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="text-[11px] font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
              Conditions (FR)
            </span>
            <input
              value={value.policies?.conditionsFr ?? ''}
              onChange={(e) =>
                onChange({
                  ...value,
                  policies: {
                    checkInFrom: value.policies?.checkInFrom ?? value.checkInTime ?? '12:00',
                    checkOutUntil: value.policies?.checkOutUntil ?? value.checkOutTime ?? '14:00',
                    allowed: value.policies?.allowed ?? [],
                    notAllowed: value.policies?.notAllowed ?? [],
                    conditionsFr: e.target.value,
                    conditionsEn: value.policies?.conditionsEn ?? ''
                  }
                })
              }
              placeholder="Entrée dès 12h00, sortie max 14h00..."
              className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
              Conditions (EN)
            </span>
            <input
              value={value.policies?.conditionsEn ?? ''}
              onChange={(e) =>
                onChange({
                  ...value,
                  policies: {
                    checkInFrom: value.policies?.checkInFrom ?? value.checkInTime ?? '12:00',
                    checkOutUntil: value.policies?.checkOutUntil ?? value.checkOutTime ?? '14:00',
                    allowed: value.policies?.allowed ?? [],
                    notAllowed: value.policies?.notAllowed ?? [],
                    conditionsFr: value.policies?.conditionsFr ?? '',
                    conditionsEn: e.target.value
                  }
                })
              }
              placeholder="Check-in from 12:00, check-out until 14:00..."
              className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            />
          </label>
        </div>
      </div>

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

  const [newSlot, setNewSlot] = React.useState('19:00');
  const slots =
    value.reservationTimeSlots && value.reservationTimeSlots.length > 0
      ? value.reservationTimeSlots
      : ['12:00', '13:00', '14:00', '18:30', '19:30', '20:30', '21:30'];

  const addSlot = () => {
    if (!/^\d{2}:\d{2}$/.test(newSlot) || slots.includes(newSlot) || slots.length >= 24) return;
    onChange({ ...value, reservationTimeSlots: [...slots, newSlot].sort() });
  };

  const removeSlot = (slot: string) => {
    const next = slots.filter((s) => s !== slot);
    onChange({ ...value, reservationTimeSlots: next.length > 0 ? next : ['19:00'] });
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

      {/* Configurable Reservation Time Slots Editor */}
      <div className="space-y-2.5 rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-3.5 dark:border-[#223D32] dark:bg-[#12271F]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-black uppercase tracking-wider text-[#064E3B] dark:text-[#34D399]">
            Reservation Time Slots ({slots.length})
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...value,
                  reservationTimeSlots: ['11:30', '12:00', '12:30', '13:00', '13:30', '14:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:30']
                })
              }
              className="rounded-full border border-[#E2E7DC] bg-white px-2.5 py-1 text-[10px] font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            >
              Lunch + Dinner
            </button>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...value,
                  reservationTimeSlots: ['18:00', '19:00', '20:00', '21:00', '22:00']
                })
              }
              className="rounded-full border border-[#E2E7DC] bg-white px-2.5 py-1 text-[10px] font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            >
              Dinner only
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {slots.map((slot) => (
            <span
              key={slot}
              className="inline-flex items-center gap-1 rounded-full bg-[#064E3B] px-2.5 py-1 font-mono text-[11px] font-bold text-white"
            >
              {slot}
              <button
                type="button"
                onClick={() => removeSlot(slot)}
                className="ml-0.5 text-[#F59E0B] hover:text-white"
                aria-label={`Remove ${slot}`}
              >
                ×
              </button>
            </span>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input
            type="time"
            value={newSlot}
            onChange={(e) => setNewSlot(e.target.value)}
            className="rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1 font-mono text-xs text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          />
          <button
            type="button"
            onClick={addSlot}
            className="rounded-full bg-[#064E3B] px-3 py-1 text-[11px] font-extrabold text-white"
          >
            + Add Slot
          </button>
        </div>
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
