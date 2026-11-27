import React from 'react';

export default function AdminModerationPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          File de Modération — Signalements & Avis Post-Interaction
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Instruction des avis vérifiés (en attente de modération avant publication publique) et des
          signalements de fiches, avec journalisation dans <code>audit_logs</code>.
        </p>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
        Endpoints opérationnels : <code>GET /api/admin/moderation</code> et{' '}
        <code>POST /api/admin/moderation/decide</code>.
      </div>
    </div>
  );
}
