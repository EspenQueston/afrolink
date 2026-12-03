'use client';

import React, { useCallback, useEffect, useState } from 'react';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

interface AdminListing {
  id: string;
  slug: string;
  officialName: string;
  commonName: string | null;
  cityCode: string;
  categoryKey: string;
  status: string;
  trustLevel: string;
}

export function AdminListingsManager() {
  const [items, setItems] = useState<AdminListing[]>([]);
  const [city, setCity] = useState('');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [slug, setSlug] = useState('');
  const [officialName, setOfficialName] = useState('');
  const [addressZh, setAddressZh] = useState('广州市越秀区环市中路100号');
  const [newCity, setNewCity] = useState<'guangzhou' | 'foshan'>('guangzhou');
  const [newCat, setNewCat] = useState('freight');
  const [toast, setToast] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (city) params.set('city', city);
    if (status) params.set('status', status);
    if (q.trim()) params.set('q', q.trim());
    const res = await fetch(`/api/admin/listings?${params.toString()}`, { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { items?: AdminListing[] };
      setItems(data.items ?? []);
    }
  }, [city, status, q]);

  useEffect(() => {
    void load();
  }, [load]);

  const runAction = async (id: string, action: 'publish' | 'suspend' | 'expire' | 'archive') => {
    setBusyId(id);
    setToast(null);
    try {
      const res = await fetch(`/api/admin/listings/${id}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem(`lst-${action}`)
        },
        body: JSON.stringify({ action, reason: `Back-office ${action}` })
      });
      if (res.ok) {
        setToast(`Action "${action}" appliquée et auditée ✓`);
        await load();
      } else {
        const err = (await res.json()) as { message?: string };
        setToast(err.message ?? 'Action refusée.');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setToast(null);
    const cleanSlug =
      slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-') ||
      `pilot-place-${Date.now().toString().slice(-5)}`;
    const res = await fetch('/api/admin/listings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idem('lst-create')
      },
      body: JSON.stringify({
        slug: cleanSlug,
        officialName,
        commonName: officialName,
        categoryKey: newCat,
        cityCode: newCity,
        addressZh,
        coordinatesWgs84:
          newCity === 'guangzhou' ? { lat: 23.1445, lng: 113.2775 } : { lat: 22.9564, lng: 113.0972 },
        spokenLanguages: ['fr', 'en', 'zh-CN'],
        translations: {
          fr: {
            title: officialName,
            summary: `Fiche créée en brouillon sur ${newCity} (${newCat}).`,
            description: `Description éditoriale initiale pour ${officialName}.`,
            addressTranslated: addressZh,
            servicesTags: [newCat]
          },
          en: {
            title: officialName,
            summary: `Draft listing in ${newCity} (${newCat}).`,
            description: `Initial editorial entry for ${officialName}.`,
            addressTranslated: addressZh,
            servicesTags: [newCat]
          }
        }
      })
    });
    if (res.ok) {
      setShowCreate(false);
      setSlug('');
      setOfficialName('');
      setToast('Fiche créée en brouillon (draft) ✓');
      await load();
    } else {
      const err = (await res.json()) as { message?: string };
      setToast(err.message ?? 'Erreur création fiche.');
    }
  };

  return (
    <div className="space-y-4">
      {toast ? (
        <div className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-emerald-300">
          {toast}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3">
        <div className="flex flex-wrap gap-2 text-xs">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher nom ou slug…"
            className="rounded-lg border border-slate-300 px-3 py-1.5"
          />
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
          >
            <option value="">2 villes</option>
            <option value="guangzhou">Guangzhou</option>
            <option value="foshan">Foshan</option>
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
          >
            <option value="">Tous statuts</option>
            <option value="published">Publié</option>
            <option value="draft">Brouillon</option>
            <option value="suspended">Suspendu</option>
            <option value="archived">Archivé</option>
          </select>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="rounded-lg bg-emerald-900 px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-800"
        >
          {showCreate ? 'Fermer' : '+ Nouvelle fiche'}
        </button>
      </div>

      {showCreate ? (
        <form
          onSubmit={handleCreate}
          className="grid gap-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 text-xs sm:grid-cols-2"
        >
          <input
            required
            placeholder="Nom officiel"
            value={officialName}
            onChange={(e) => setOfficialName(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2"
          />
          <input
            placeholder="slug-unique (optionnel)"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono"
          />
          <select
            value={newCity}
            onChange={(e) => setNewCity(e.target.value as 'guangzhou' | 'foshan')}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2"
          >
            <option value="guangzhou">Guangzhou</option>
            <option value="foshan">Foshan</option>
          </select>
          <select
            value={newCat}
            onChange={(e) => setNewCat(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2"
          >
            <option value="markets">Marchés</option>
            <option value="freight">Transitaires</option>
            <option value="sourcing">Sourcing</option>
            <option value="interpreters">Interprètes</option>
            <option value="hotels">Hôtels</option>
            <option value="offices">Bureaux</option>
            <option value="restaurants">Restaurants</option>
            <option value="business_services">Services entreprises</option>
          </select>
          <input
            required
            placeholder="Adresse chinoise (中文)"
            value={addressZh}
            onChange={(e) => setAddressZh(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 sm:col-span-2"
          />
          <button
            type="submit"
            className="rounded-lg bg-emerald-900 py-2 font-extrabold text-white sm:col-span-2"
          >
            Créer la fiche en brouillon
          </button>
        </form>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-sm"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                  {item.status}
                </span>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                  {item.trustLevel}
                </span>
              </div>
              <p className="mt-2 text-sm font-extrabold text-slate-900">
                {item.commonName ?? item.officialName}
              </p>
              <p className="font-mono text-[11px] text-slate-500">
                {item.cityCode} · {item.categoryKey} · /{item.slug}
              </p>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2.5">
              {item.status !== 'published' && item.status !== 'archived' ? (
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => void runAction(item.id, 'publish')}
                  className="rounded-lg bg-emerald-800 px-2.5 py-1 font-bold text-white"
                >
                  Publier
                </button>
              ) : null}
              {item.status !== 'suspended' ? (
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => void runAction(item.id, 'suspend')}
                  className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 font-bold text-amber-900"
                >
                  Suspendre
                </button>
              ) : null}
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() => void runAction(item.id, 'expire')}
                className="rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-700"
              >
                Expirer
              </button>
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() => void runAction(item.id, 'archive')}
                className="rounded-lg border border-[#E2E7DC] bg-[#F3F5EE] px-2.5 py-1 font-semibold text-[#0B1F17]"
              >
                Archiver
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
