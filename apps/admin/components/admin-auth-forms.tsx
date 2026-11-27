'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export function AdminSignInForm() {
  const router = useRouter();
  const [email, setEmail] = useState('ops.admin@afrolink.test');
  const [role, setRole] = useState<'admin' | 'editor' | 'verifier' | 'moderator' | 'sales'>('admin');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/auth/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('adm-login')
        },
        body: JSON.stringify({
          email,
          staffRoles: [role]
        })
      });
      if (!res.ok) {
        const data = (await res.json()) as { message?: string };
        setError(data.message ?? 'Accès refusé.');
        return;
      }
      router.push('/auth/mfa');
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 text-xs sm:text-sm">
      {error ? (
        <div className="rounded-xl border border-[#F59E0B] bg-[#FEF3C7] p-3 text-xs font-semibold text-[#92400E]">
          {error}
        </div>
      ) : null}
      <div>
        <label className="font-semibold text-slate-700">E-mail collaborateur</label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
        />
      </div>
      <div>
        <label className="font-semibold text-slate-700">Rôle RBAC</label>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as typeof role)}
          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
        >
          <option value="admin">Administrateur</option>
          <option value="editor">Éditeur (Catalogue & Guides)</option>
          <option value="verifier">Vérificateur KYB</option>
          <option value="moderator">Modérateur Confiance</option>
          <option value="sales">Commercial B2B (Leads & Crédits)</option>
        </select>
      </div>
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-xl bg-slate-950 py-2.5 font-extrabold text-emerald-400 hover:bg-slate-900"
      >
        {busy ? 'Authentification…' : 'Continuer vers la validation MFA (AAL2) →'}
      </button>
    </form>
  );
}

export function AdminMfaForm() {
  const router = useRouter();
  const [code, setCode] = useState('000000');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/auth/mfa', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('adm-mfa')
        },
        body: JSON.stringify({ code, method: 'totp' })
      });
      if (!res.ok) {
        const data = (await res.json()) as { message?: string };
        setError(data.message ?? 'Code MFA invalide.');
        return;
      }
      router.push('/dashboard');
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 text-xs sm:text-sm">
      {error ? (
        <div className="rounded-xl border border-[#F59E0B] bg-[#FEF3C7] p-3 text-xs font-semibold text-[#92400E]">
          {error}
        </div>
      ) : null}
      <div>
        <label className="font-semibold text-slate-700">Code TOTP (6 chiffres)</label>
        <input
          type="text"
          required
          minLength={6}
          maxLength={12}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-base tracking-widest"
        />
        <p className="mt-1 text-[11px] text-slate-500">Environnement local : utilisez 000000.</p>
      </div>
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-xl bg-emerald-900 py-2.5 font-extrabold text-white hover:bg-emerald-800"
      >
        {busy ? 'Vérification…' : 'Activer la session AAL2 ✓'}
      </button>
    </form>
  );
}
