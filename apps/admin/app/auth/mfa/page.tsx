import React from 'react';
import { AdminMfaForm } from '@/components/admin-auth-forms';

export default function AdminMfaPage() {
  return (
    <section className="mx-auto max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">Vérification MFA (AAL2)</h1>
        <p className="mt-1 text-xs text-slate-600">
          Validez votre facteur fort TOTP/WebAuthn pour débloquer l’accès au Back-Office.
        </p>
      </div>
      <AdminMfaForm />
    </section>
  );
}
