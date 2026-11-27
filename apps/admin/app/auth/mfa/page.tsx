import React from 'react';

export default function AdminMfaPage() {
  return (
    <section className="mx-auto max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-8">
      <h1 className="text-2xl font-extrabold text-slate-900">
        Vérification MFA Requise (AAL2)
      </h1>
      <p className="text-sm text-slate-600">
        Saisissez votre code d’authentification forte (`POST /api/admin/auth/mfa`) pour activer
        votre session d’administration.
      </p>
    </section>
  );
}
