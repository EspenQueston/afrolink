import React from 'react';
import { AdminSignInForm } from '@/components/admin-auth-forms';

export default function AdminSignInPage() {
  return (
    <section className="mx-auto max-w-md space-y-4 rounded-2xl border border-[#E8E0C9] bg-white p-6">
      <h1 className="text-lg font-extrabold text-[#0B1F17]">AfroLink Ops · Connexion</h1>
      <AdminSignInForm />
    </section>
  );
}
