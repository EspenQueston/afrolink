import React from 'react';
import { AdminMfaForm } from '@/components/admin-auth-forms';

export default async function AdminMfaPage({ searchParams }: { searchParams: Promise<{ setup?: string }> }) {
  const { setup } = await searchParams;
  const firstTime = setup === '1';
  return (
    <section className="mx-auto w-full max-w-sm rounded-3xl border border-[#E2E7DC] bg-white p-7 shadow-[0_20px_50px_-30px_rgba(11,31,23,0.35)]">
      <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-[#064E3B]/10 text-[#064E3B]">
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6l-7-3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="m9 12 2 2 4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1F17]">
        {firstTime ? 'Activez l’authentification' : 'Vérification'}
      </h1>
      <p className="mb-6 mt-1 text-sm text-[#5F6E66]">
        {firstTime ? 'Scannez le QR code, puis entrez le code affiché.' : 'Code de votre application d’authentification.'}
      </p>
      <AdminMfaForm setup={firstTime} />
    </section>
  );
}
