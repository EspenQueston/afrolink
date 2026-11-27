import React from 'react';
import { AdminSignInForm } from '@/components/admin-auth-forms';

export default function AdminSignInPage() {
  return (
    <section className="mx-auto max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">Connexion Staff AfroLink</h1>
        <p className="mt-1 text-xs text-slate-600">
          Accès nominatif restreint au personnel habilité. Une seconde étape MFA (AAL2) est exigée
          avant toute opération sensible.
        </p>
      </div>
      <AdminSignInForm />
    </section>
  );
}
