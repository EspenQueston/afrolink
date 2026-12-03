import React from 'react';
import { isDemoAuthAllowed } from '@afrolink/auth';
import { AdminSignInForm } from '@/components/admin-auth-forms';

export default function AdminSignInPage() {
  return (
    <section className="mx-auto w-full max-w-sm rounded-3xl border border-[#E2E7DC] bg-white p-7 shadow-[0_20px_50px_-30px_rgba(11,31,23,0.35)]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/afrolink-app-icon.png" alt="AfroLink" width={44} height={44} className="mb-5 h-11 w-11 rounded-xl" />
      <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1F17]">Espace équipe</h1>
      <p className="mb-6 mt-1 text-sm text-[#5F6E66]">Connexion sécurisée</p>
      <AdminSignInForm demo={isDemoAuthAllowed()} />
    </section>
  );
}
