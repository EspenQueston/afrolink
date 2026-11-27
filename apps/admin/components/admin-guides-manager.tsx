'use client';

import React, { useCallback, useEffect, useState } from 'react';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

interface GuideRow {
  id: string;
  slug: string;
  cityCode: string | null;
  status: string;
  version: number;
}

export function AdminGuidesManager() {
  const [guides, setGuides] = useState<GuideRow[]>([]);
  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/guides', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { items?: GuideRow[] };
      setGuides(data.items ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSlug =
      slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-') ||
      `guide-corridor-${Date.now().toString().slice(-4)}`;
    const res = await fetch('/api/admin/guides', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idem('guide-new')
      },
      body: JSON.stringify({
        slug: cleanSlug,
        cityCode: 'guangzhou',
        status: 'published',
        isSponsored: false,
        translations: {
          fr: {
            title,
            excerpt: 'Guide terrain vérifié pour le corridor Guangzhou–Foshan.',
            bodyMdx: `## ${title}\n\nPoints de contrôle essentiels avant commande et expédition.`
          },
          en: {
            title,
            excerpt: 'Verified field guide for the Guangzhou–Foshan trade corridor.',
            bodyMdx: `## ${title}\n\nEssential verification checkpoints before placing orders.`
          }
        }
      })
    });
    setToast(res.ok ? 'Guide publié en FR/EN ✓' : 'Erreur création guide.');
    if (res.ok) {
      setSlug('');
      setTitle('');
      await load();
    }
  };

  return (
    <div className="space-y-4 text-xs">
      {toast ? (
        <div className="rounded-xl bg-slate-900 px-4 py-2 font-semibold text-emerald-300">
          {toast}
        </div>
      ) : null}

      <form
        onSubmit={handleCreate}
        className="grid gap-2.5 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3"
      >
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Titre du guide éditorial"
          className="rounded-lg border border-slate-300 px-3 py-2"
        />
        <input
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          placeholder="slug-seo-guide"
          className="rounded-lg border border-slate-300 px-3 py-2 font-mono"
        />
        <button
          type="submit"
          className="rounded-lg bg-emerald-900 py-2 font-extrabold text-white"
        >
          + Publier le guide
        </button>
      </form>

      <div className="grid gap-3 sm:grid-cols-2">
        {guides.map((g) => (
          <div key={g.id} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="font-mono font-bold text-emerald-900">/{g.slug}</p>
            <p className="mt-1 text-slate-600">
              {g.cityCode ?? 'Corridor'} · {g.status} · v{g.version}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
