'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import type { PartnerCrmItem } from '@/lib/admin-commercial-store';

export function AdminPartnersManager() {
  const [items, setItems] = useState<PartnerCrmItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch('/api/admin/partners', { cache: 'no-store' });
        const data = await res.json();
        if (!res.ok) setError(data?.message ?? 'Accès refusé.');
        else setItems(data.items ?? []);
      } catch {
        setError('Erreur réseau.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <div className="h-32 animate-pulse rounded-2xl bg-white" />;
  if (error) return <p className="rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-700">{error}</p>;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-4">
          <p className="text-xs font-semibold text-[#5F6E66]">Organisations partenaires</p>
          <p className="mt-1 text-2xl font-extrabold text-[#0B1F17]">{items.length}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-4">
          <p className="text-xs font-semibold text-[#5F6E66]">Crédits cumulés en portefeuille</p>
          <p className="mt-1 text-2xl font-extrabold text-[#064E3B]">
            {items.reduce((acc, i) => acc + i.creditBalance, 0)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-4">
          <p className="text-xs font-semibold text-[#5F6E66]">Affaires conclues (Won)</p>
          <p className="mt-1 text-2xl font-extrabold text-[#0B1F17]">
            {items.reduce((acc, i) => acc + i.dealsWon, 0)}
          </p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E2E7DC] bg-white shadow-sm">
        <table className="min-w-full divide-y divide-[#E2E7DC] text-left text-xs sm:text-sm">
          <thead className="bg-[#F3F5EE] text-xs font-bold uppercase text-[#5F6E66]">
            <tr>
              <th className="px-4 py-3">Partenaire</th>
              <th className="px-4 py-3">Confiance</th>
              <th className="px-4 py-3">Plan</th>
              <th className="px-4 py-3">Crédits</th>
              <th className="px-4 py-3">Leads (Reçus / Acceptés / Gagnés)</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E7DC]">
            {items.map((p) => (
              <tr key={p.organizationId}>
                <td className="px-4 py-3">
                  <p className="font-bold text-[#0B1F17]">{p.displayName}</p>
                  <p className="text-xs text-[#5F6E66]">{p.legalName}</p>
                </td>
                <td className="px-4 py-3">
                  <span className="rounded-md border border-[#064E3B] px-2 py-0.5 text-[11px] font-bold text-[#064E3B]">
                    {p.trustStatus}
                  </span>
                </td>
                <td className="px-4 py-3 font-bold uppercase text-[#D97706]">{p.activePlan}</td>
                <td className="px-4 py-3 font-mono font-bold">{p.creditBalance}</td>
                <td className="px-4 py-3 font-mono text-xs">
                  {p.leadsReceived} / {p.leadsAccepted} / {p.dealsWon}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    <Link href="/billing" className="text-xs font-bold text-[#064E3B] hover:underline">
                      Abonnement &amp; Crédits
                    </Link>
                    <Link href="/campaigns" className="text-xs font-semibold text-[#5F6E66] hover:underline">
                      Sponsoring
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
