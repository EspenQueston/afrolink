import React from 'react';

export default function AdminGuidesCmsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          CMS Guides Éditoriaux Multilingues SEO
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Gestion des guides pratiques Guangzhou & Foshan (`fr`/`en`, `hreflang`, JSON-LD `Article`,
          statut sponsorisé distinct et dates de contrôle).
        </p>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
        Endpoints opérationnels : <code>GET/POST /api/admin/guides</code> et{' '}
        <code>PATCH /api/admin/guides/[slug]</code>.
      </div>
    </div>
  );
}
