'use client';

import React, { useCallback, useEffect, useState } from 'react';

interface AdminBookingItem {
  id: string;
  referenceCode: string;
  bookingType: 'hotel' | 'restaurant' | 'freight' | 'sourcing' | 'interpreter' | 'office';
  listingSlug: string;
  listingName: string;
  guestName: string;
  phoneOrWhatsapp: string;
  unitName?: string | null;
  roomCount?: number | null;
  checkIn?: string | null;
  checkOut?: string | null;
  reservationDate?: string | null;
  reservationTime?: string | null;
  partySize?: number | null;
  status: 'new' | 'contacted' | 'confirmed' | 'cancelled';
  adminEmailTo: string;
  adminEmailStatus: 'sent' | 'logged_no_provider' | 'failed';
  createdAt: string;
}

export function AdminBookingsManager() {
  const [items, setItems] = useState<AdminBookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<
    '' | 'hotel' | 'restaurant' | 'freight' | 'sourcing' | 'interpreter' | 'office'
  >('');
  const [statusFilter, setStatusFilter] = useState<'' | 'new' | 'contacted' | 'confirmed' | 'cancelled'>('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (typeFilter) qs.set('bookingType', typeFilter);
      if (statusFilter) qs.set('status', statusFilter);
      const res = await fetch(`/api/admin/bookings?${qs.toString()}`, { cache: 'no-store' });
      if (!res.ok) {
        setError('Could not load bookings.');
        return;
      }
      const data = (await res.json()) as { items?: AdminBookingItem[] };
      setItems(data.items ?? []);
    } catch {
      setError('Network error while loading bookings.');
    } finally {
      setLoading(false);
    }
  }, [typeFilter, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateStatus = async (
    id: string,
    status: 'new' | 'contacted' | 'confirmed' | 'cancelled'
  ) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/bookings/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        setItems((prev) => prev.map((b) => (b.id === id ? { ...b, status } : b)));
      }
    } finally {
      setBusyId(null);
    }
  };

  const hotelsCount = items.filter((i) => i.bookingType === 'hotel').length;
  const restosCount = items.filter((i) => i.bookingType === 'restaurant').length;
  const newCount = items.filter((i) => i.status === 'new').length;
  const confirmedCount = items.filter((i) => i.status === 'confirmed').length;

  return (
    <div className="space-y-4">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">
          Bookings & Direct B2B Inquiries
        </h1>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-full border border-[#E2E7DC] bg-white px-3.5 py-1.5 text-[11px] font-extrabold text-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#34D399]"
        >
          Refresh
        </button>
      </div>

      {/* Compact KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl bg-[#064E3B] p-3.5 text-white">
          <p className="text-[11px] font-bold text-[#A7F3D0]">Total Bookings</p>
          <p className="mt-1.5 text-2xl font-black leading-none">{items.length}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3.5 dark:border-[#223D32] dark:bg-[#12271F]">
          <p className="text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">New / Pending</p>
          <p className="mt-1.5 text-2xl font-black leading-none text-[#F59E0B]">{newCount}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3.5 dark:border-[#223D32] dark:bg-[#12271F]">
          <p className="text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">Hotels · Restos</p>
          <p className="mt-1.5 text-2xl font-black leading-none text-[#0B1F17] dark:text-white">
            {hotelsCount} · {restosCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3.5 dark:border-[#223D32] dark:bg-[#12271F]">
          <p className="text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">Confirmed</p>
          <p className="mt-1.5 text-2xl font-black leading-none text-[#064E3B] dark:text-[#34D399]">
            {confirmedCount}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { k: '', label: 'All Types' },
            { k: 'hotel', label: 'Hotels' },
            { k: 'restaurant', label: 'Restaurants' },
            { k: 'freight', label: 'Freight' },
            { k: 'sourcing', label: 'Sourcing' },
            { k: 'interpreter', label: 'Interpreters' },
            { k: 'office', label: 'Offices / Advisory' }
          ] as const
        ).map((t) => (
          <button
            key={t.k || 'all'}
            type="button"
            onClick={() => setTypeFilter(t.k)}
            className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${
              typeFilter === t.k
                ? 'bg-[#064E3B] text-white'
                : 'border border-[#E2E7DC] bg-white text-[#4B5B53] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#C2D1C9]'
            }`}
          >
            {t.label}
          </button>
        ))}

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="rounded-full border border-[#E2E7DC] bg-white px-3 py-1 text-[11px] font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
        >
          <option value="">All Statuses</option>
          <option value="new">New</option>
          <option value="contacted">Contacted</option>
          <option value="confirmed">Confirmed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {error ? (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">{error}</p>
      ) : null}

      {/* Bookings List */}
      <div className="space-y-2.5">
        {loading ? (
          <p className="text-xs text-[#5F6E66]">Loading bookings…</p>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E7DC] bg-white p-6 text-center text-xs text-[#5F6E66] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#8FA49A]">
            No bookings received yet.
          </div>
        ) : (
          items.map((b) => {
            const cleanPhone = b.phoneOrWhatsapp.replace(/[^\d+]/g, '');
            return (
              <div
                key={b.id}
                className="flex flex-col gap-3 rounded-2xl border border-[#E2E7DC] bg-white p-4 dark:border-[#223D32] dark:bg-[#12271F] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#064E3B] px-2 py-0.5 font-mono text-[10px] font-black text-[#F59E0B]">
                      {b.referenceCode}
                    </span>
                    <span className="rounded-full bg-[#F3F5EE] px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#064E3B] dark:bg-[#091812] dark:text-[#34D399]">
                      {b.bookingType}
                    </span>
                    <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-black uppercase text-[#92400E] dark:bg-[#F59E0B]/20 dark:text-[#F59E0B]">
                      {b.status}
                    </span>
                    <span className="text-[10px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                      Email ({b.adminEmailTo}):{' '}
                      {b.adminEmailStatus === 'sent' ? '✓ Sent' : 'Logged'}
                    </span>
                  </div>
                  <p className="truncate text-sm font-black text-[#0B1F17] dark:text-white">
                    {b.listingName} — {b.guestName}{' '}
                    <span className="font-mono text-xs font-bold text-[#064E3B] dark:text-[#34D399]">
                      ({b.phoneOrWhatsapp})
                    </span>
                  </p>
                  <p className="text-xs font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                    {b.bookingType === 'hotel'
                      ? `${b.unitName ?? 'Room'} · ${b.roomCount ?? 1} room(s) · ${b.checkIn} → ${b.checkOut}`
                      : b.bookingType === 'restaurant'
                        ? `${b.reservationDate} at ${b.reservationTime} · ${b.partySize ?? 2} guests`
                        : `${b.unitName ?? 'B2B inquiry'}${b.checkIn ? ` · Start: ${b.checkIn}` : ''}`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {cleanPhone ? (
                    <a
                      href={`https://wa.me/${cleanPhone.replace(/^\+/, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-[#E2E7DC] bg-[#F3F5EE] px-2.5 py-1 text-[11px] font-bold text-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#34D399]"
                    >
                      WhatsApp ↗
                    </a>
                  ) : null}
                  {b.status !== 'contacted' ? (
                    <button
                      type="button"
                      disabled={busyId === b.id}
                      onClick={() => void updateStatus(b.id, 'contacted')}
                      className="rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                    >
                      Contacted
                    </button>
                  ) : null}
                  {b.status !== 'confirmed' ? (
                    <button
                      type="button"
                      disabled={busyId === b.id}
                      onClick={() => void updateStatus(b.id, 'confirmed')}
                      className="rounded-lg bg-[#064E3B] px-2.5 py-1 text-[11px] font-extrabold text-white"
                    >
                      Confirm
                    </button>
                  ) : null}
                  {b.status !== 'cancelled' ? (
                    <button
                      type="button"
                      disabled={busyId === b.id}
                      onClick={() => void updateStatus(b.id, 'cancelled')}
                      className="rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-bold text-red-600"
                    >
                      Cancel
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
