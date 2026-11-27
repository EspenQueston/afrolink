import React from 'react';
import { AdminSignInForm } from '@/components/admin-auth-forms';

export default function AdminSignInPage() {
  return (
    <section className="mx-auto max-w-md space-y-4 rounded-2xl border border-[#E4E7E4] bg-white p-6">
      <h1 className="text-lg font-extrabold text-[#0F172A]">AfroLink Ops · Connexion</h1>
      <AdminSignInForm />
    </section>
  );
}
