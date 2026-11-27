import React from 'react';

export default function AdminSignInPage() {
  return (
    <section className="mx-auto max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-8">
      <h1 className="text-2xl font-extrabold text-slate-900">
        Connexion Back-Office AfroLink
      </h1>
      <p className="text-sm text-slate-600">
        Accès réservé aux comptes staff nominatifs (`editor`, `verifier`, `moderator`, `sales`,
        `admin`). Une validation MFA de niveau `aal2` est obligatoire après authentification.
      </p>
    </section>
  );
}
