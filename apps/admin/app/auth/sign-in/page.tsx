import React from 'react';
import { isDemoAuthAllowed } from '@afrolink/auth';
import { AdminSignInForm } from '@/components/admin-auth-forms';

export default function AdminSignInPage() {
  return (
    <section className="mx-auto w-full max-w-[400px] rounded-[28px] border border-[#064E3B]/15 bg-white/95 p-7 shadow-[0_24px_60px_-24px_rgba(4,47,36,0.45)] backdrop-blur-xl dark:border-emerald-400/20 dark:bg-[#081F17]/90 sm:p-8">
      <div className="mb-5 flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/afrolink-app-icon.png"
          alt="AfroLink"
          width={44}
          height={44}
          className="h-11 w-11 rounded-xl ring-1 ring-emerald-500/25"
        />
        <span className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">
          AfroLink <span className="text-xs font-extrabold uppercase tracking-wider text-[#064E3B] dark:text-emerald-300">Admin</span>
        </span>
      </div>
      <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1F17] dark:text-white">Espace équipe</h1>
      <p className="mb-6 mt-1 text-sm text-[#526B60] dark:text-emerald-200/70">Connexion sécurisée</p>
      <AdminSignInForm demo={isDemoAuthAllowed()} />
    </section>
  );
}
