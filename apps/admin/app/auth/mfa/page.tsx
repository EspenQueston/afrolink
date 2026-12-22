import React from 'react';
import { AdminMfaForm } from '@/components/admin-auth-forms';

export default async function AdminMfaPage({ searchParams }: { searchParams: Promise<{ setup?: string }> }) {
  const { setup } = await searchParams;
  const firstTime = setup === '1';
  return (
    <section className="mx-auto w-full max-w-[400px] rounded-[28px] border border-[#064E3B]/15 bg-white/95 p-7 shadow-[0_24px_60px_-24px_rgba(4,47,36,0.45)] backdrop-blur-xl dark:border-emerald-400/20 dark:bg-[#081F17]/90 sm:p-8">
      <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-[#064E3B]/10 text-[#064E3B] dark:bg-emerald-500/15 dark:text-emerald-300">
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6l-7-3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="m9 12 2 2 4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1F17] dark:text-white">
        {firstTime ? 'Activez l’authentification' : 'Vérification'}
      </h1>
      <p className="mb-6 mt-1 text-sm text-[#526B60] dark:text-emerald-200/70">
        {firstTime ? 'Scannez le QR code, puis entrez le code affiché.' : 'Code de votre application d’authentification.'}
      </p>
      <AdminMfaForm setup={firstTime} />
    </section>
  );
}
