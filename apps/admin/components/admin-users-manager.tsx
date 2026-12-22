'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

interface AdminUserRow {
  id: string;
  email: string;
  displayName: string;
  phoneE164: string | null;
  countryCode: string | null;
  preferredLocale: 'fr' | 'en' | 'pt' | 'zh-CN';
  isBlocked: boolean;
  deletionRequestedAt: string | null;
  staffRoles: string[];
  stats: { favorites: number; trips: number; requests: number; reviews: number };
  createdAt: string;
}

interface UserSummary {
  total: number;
  active: number;
  blocked: number;
  deleted: number;
}

interface UserForm {
  id: string | null;
  email: string;
  displayName: string;
  phoneE164: string;
  countryCode: string;
  preferredLocale: 'fr' | 'en' | 'pt' | 'zh-CN';
}

const EMPTY_FORM: UserForm = {
  id: null,
  email: '',
  displayName: '',
  phoneE164: '',
  countryCode: 'SN',
  preferredLocale: 'fr'
};

export function AdminUsersManager() {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [summary, setSummary] = useState<UserSummary>({ total: 0, active: 0, blocked: 0, deleted: 0 });
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | 'active' | 'blocked' | 'deleted'>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<UserForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const notify = (text: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ tone, text });
    setTimeout(() => setToast((cur) => (cur?.text === text ? null : cur)), 4000);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (statusFilter) params.set('status', statusFilter);
      const res = await fetch(`/api/admin/users?${params.toString()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { items?: AdminUserRow[]; summary?: UserSummary };
        setUsers(data.items ?? []);
        if (data.summary) setSummary(data.summary);
      }
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (u: AdminUserRow) => {
    setForm({
      id: u.id,
      email: u.email,
      displayName: u.displayName,
      phoneE164: u.phoneE164 ?? '',
      countryCode: u.countryCode ?? '',
      preferredLocale: u.preferredLocale
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (form.id) {
        const res = await fetch(`/api/admin/users/${form.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': idem('usr-patch')
          },
          body: JSON.stringify({
            displayName: form.displayName.trim(),
            phoneE164: form.phoneE164.trim() || null,
            countryCode: form.countryCode.trim().toUpperCase() || null,
            preferredLocale: form.preferredLocale
          })
        });
        if (!res.ok) {
          const err = (await res.json()) as { message?: string };
          notify(err.message ?? 'Update failed.', 'err');
          return;
        }
        setModalOpen(false);
        notify('User profile updated.');
        await load();
      } else {
        const res = await fetch('/api/admin/users', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': idem('usr-create')
          },
          body: JSON.stringify({
            email: form.email.trim(),
            displayName: form.displayName.trim(),
            phoneE164: form.phoneE164.trim() || null,
            countryCode: form.countryCode.trim().toUpperCase() || null,
            preferredLocale: form.preferredLocale
          })
        });
        if (!res.ok) {
          const err = (await res.json()) as { message?: string };
          notify(err.message ?? 'Create failed.', 'err');
          return;
        }
        setModalOpen(false);
        notify('User created & audited.');
        await load();
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleBlock = async (u: AdminUserRow) => {
    setBusyId(u.id);
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('usr-block')
        },
        body: JSON.stringify({ isBlocked: !u.isBlocked })
      });
      if (res.ok) {
        notify(u.isBlocked ? 'User unblocked.' : 'User blocked & all sessions revoked.');
        await load();
      } else {
        const err = (await res.json()) as { message?: string };
        notify(err.message ?? 'Action denied.', 'err');
      }
    } finally {
      setBusyId(null);
    }
  };

  const revokeSessions = async (u: AdminUserRow) => {
    setBusyId(u.id);
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('usr-revoke')
        },
        body: JSON.stringify({ revokeSessions: true })
      });
      if (res.ok) {
        notify(`Sessions revoked for ${u.displayName}.`);
      } else {
        const err = (await res.json()) as { message?: string };
        notify(err.message ?? 'Action denied.', 'err');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleAnonymize = async (u: AdminUserRow) => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`GDPR Anonymize "${u.displayName}"? Personal info will be permanently wiped.`)
    ) {
      return;
    }
    setBusyId(u.id);
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: 'DELETE',
        headers: { 'Idempotency-Key': idem('usr-anon') }
      });
      if (res.ok) {
        notify('User anonymized per GDPR/PIPL.');
        await load();
      } else {
        const err = (await res.json()) as { message?: string };
        notify(err.message ?? 'Cannot anonymize user.', 'err');
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">
            Users Management
          </h1>
          <p className="mt-0.5 text-xs font-medium text-[#5F6E66] dark:text-[#8FA49A]">
            Manage buyers, travelers, and partners · profile edits, access blocks, and GDPR anonymization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCreate}
            className="rounded-full bg-[#064E3B] px-3.5 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-[#053F30]"
          >
            + Add User
          </button>
          <Link
            href="/team"
            className="rounded-full border border-[#0B1F17]/20 bg-white px-3.5 py-1.5 text-[11px] font-extrabold text-[#0B1F17] transition hover:border-[#064E3B] hover:text-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
          >
            Team & Roles →
          </Link>
        </div>
      </div>

      {toast ? (
        <div
          role="status"
          className={`rounded-2xl px-4 py-2.5 text-xs font-bold ${
            toast.tone === 'ok' ? 'bg-[#064E3B] text-white' : 'bg-red-600 text-white'
          }`}
        >
          {toast.text}
        </div>
      ) : null}

      {/* Compact 4-Card KPI Strip (Dashboard standard) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl bg-[#064E3B] p-3.5 text-white shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[11px] font-bold text-white/85">Total Users</span>
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/15 text-[#F59E0B]">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-3 w-3" aria-hidden>
                <path d="M5 11 11 5M6 5h5v5" />
              </svg>
            </span>
          </div>
          <p className="mt-1.5 text-2xl font-black leading-none tracking-tight">{summary.total}</p>
        </div>

        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3.5 dark:border-[#223D32] dark:bg-[#12271F]">
          <span className="text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">Active</span>
          <p className="mt-1.5 text-2xl font-black leading-none tracking-tight text-[#064E3B] dark:text-[#34D399]">
            {summary.active}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3.5 dark:border-[#223D32] dark:bg-[#12271F]">
          <span className="text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">Blocked</span>
          <p className="mt-1.5 text-2xl font-black leading-none tracking-tight text-[#F59E0B]">{summary.blocked}</p>
        </div>

        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3.5 dark:border-[#223D32] dark:bg-[#12271F]">
          <span className="text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">Anonymized</span>
          <p className="mt-1.5 text-2xl font-black leading-none tracking-tight text-[#0B1F17] dark:text-white">
            {summary.deleted}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-3 dark:border-[#223D32] dark:bg-[#12271F]">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, email, phone, country, UUID…"
          className="min-w-[220px] flex-1 rounded-full border border-[#E2E7DC] bg-white px-3.5 py-2 text-xs font-medium text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
        />
        {(
          [
            { key: '' as const, label: 'All' },
            { key: 'active' as const, label: 'Active' },
            { key: 'blocked' as const, label: 'Blocked' },
            { key: 'deleted' as const, label: 'Anonymized' }
          ] as const
        ).map((tab) => (
          <button
            key={tab.key || 'all'}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
              statusFilter === tab.key
                ? 'bg-[#064E3B] text-white'
                : 'border border-[#E2E7DC] bg-white text-[#4B5B53] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Users Table */}
      <div className="overflow-x-auto rounded-3xl border border-[#E2E7DC] bg-white dark:border-[#223D32] dark:bg-[#12271F]">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="border-b border-[#E2E7DC] bg-[#F3F5EE]/70 text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#8FA49A]">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-3 py-3">Contact & Locale</th>
              <th className="px-3 py-3">Activity</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E7DC] dark:divide-[#223D32]">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center font-semibold text-[#5F6E66]">
                  Loading users…
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center font-semibold text-[#5F6E66]">
                  No users found.
                </td>
              </tr>
            ) : (
              users.map((u) => {
                const initials = (u.displayName || u.email || 'U').slice(0, 2).toUpperCase();
                return (
                  <tr key={u.id} className="transition hover:bg-[#F3F5EE]/50 dark:hover:bg-[#091812]/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#064E3B] text-xs font-black text-[#F59E0B]">
                          {initials}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate font-black text-[#0B1F17] dark:text-white">
                              {u.displayName}
                            </p>
                            {u.staffRoles.map((r) => (
                              <span
                                key={r}
                                className="rounded-md bg-[#FEF3C7] px-1.5 py-0.5 text-[9px] font-black uppercase text-[#92400E]"
                              >
                                {r}
                              </span>
                            ))}
                          </div>
                          <p className="truncate text-[11px] font-medium text-[#5F6E66] dark:text-[#8FA49A]">
                            {u.email || u.id.slice(0, 12)}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-mono text-[11px] font-bold text-[#0B1F17] dark:text-white">
                        {u.phoneE164 ?? '—'}
                      </p>
                      <p className="text-[10px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                        {u.countryCode ?? 'INTL'} · {u.preferredLocale.toUpperCase()}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-[11px] font-semibold text-[#4B5B53] dark:text-[#C2D1C9]">
                      {u.stats.favorites} fav · {u.stats.trips} trips · {u.stats.requests} req
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                          u.deletionRequestedAt
                            ? 'bg-[#F3F5EE] text-[#5F6E66]'
                            : u.isBlocked
                              ? 'bg-[#FEF3C7] text-[#92400E]'
                              : 'bg-[#064E3B] text-white'
                        }`}
                      >
                        {u.deletionRequestedAt ? 'Anonymized' : u.isBlocked ? 'Blocked' : 'Active'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          className="rounded-full border border-[#E2E7DC] bg-white px-3 py-1 text-[11px] font-extrabold text-[#0B1F17] hover:border-[#064E3B] hover:text-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                        >
                          Edit
                        </button>
                        {!u.deletionRequestedAt ? (
                          <>
                            <button
                              type="button"
                              disabled={busyId === u.id}
                              onClick={() => void toggleBlock(u)}
                              className={`rounded-full px-3 py-1 text-[11px] font-extrabold disabled:opacity-50 ${
                                u.isBlocked
                                  ? 'bg-[#064E3B] text-white'
                                  : 'border border-[#F59E0B]/40 bg-[#FEF3C7]/70 text-[#92400E]'
                              }`}
                            >
                              {u.isBlocked ? 'Unblock' : 'Block'}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === u.id}
                              onClick={() => void revokeSessions(u)}
                              className="rounded-full border border-[#E2E7DC] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0B1F17] hover:border-[#064E3B] hover:text-[#064E3B] disabled:opacity-50 dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                            >
                              Revoke Sessions
                            </button>
                            <button
                              type="button"
                              disabled={busyId === u.id}
                              onClick={() => void handleAnonymize(u)}
                              className="rounded-full border border-[#E2E7DC] px-2.5 py-1 text-[11px] font-bold text-[#5F6E66] hover:border-red-400 hover:text-red-600 disabled:opacity-50"
                            >
                              GDPR Wipe
                            </button>
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit User Modal */}
      {modalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F17]/70 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleSave}
            className="w-full max-w-md overflow-hidden rounded-3xl border border-[#E2E7DC] bg-white shadow-2xl dark:border-[#223D32] dark:bg-[#0B1F17]"
          >
            <div className="flex items-center justify-between bg-[#064E3B] px-5 py-4 text-white">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#F59E0B]">
                  User Directory
                </p>
                <h2 className="text-base font-black">
                  {form.id ? 'Edit User Profile' : 'Add New User'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-xs font-black text-white"
              >
                ✕
              </button>
            </div>
            <div className="space-y-3 p-5 text-xs">
              <label className="block space-y-1">
                <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Email *</span>
                <input
                  type="email"
                  required
                  disabled={Boolean(form.id)}
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="buyer@company.com"
                  className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-[#0B1F17] disabled:opacity-60 dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Display Name *</span>
                <input
                  required
                  value={form.displayName}
                  onChange={(e) => setForm((p) => ({ ...p, displayName: e.target.value }))}
                  placeholder="Amadou Diallo"
                  className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Phone (E.164)</span>
                  <input
                    value={form.phoneE164}
                    onChange={(e) => setForm((p) => ({ ...p, phoneE164: e.target.value }))}
                    placeholder="+22177..."
                    className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-mono text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Country Code</span>
                  <input
                    maxLength={2}
                    value={form.countryCode}
                    onChange={(e) => setForm((p) => ({ ...p, countryCode: e.target.value.toUpperCase() }))}
                    placeholder="SN / CI / CN"
                    className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-mono uppercase text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Preferred Locale</span>
                <select
                  value={form.preferredLocale}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, preferredLocale: e.target.value as UserForm['preferredLocale'] }))
                  }
                  className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                >
                  <option value="fr">Français (FR)</option>
                  <option value="en">English (EN)</option>
                  <option value="zh-CN">中文 (ZH-CN)</option>
                  <option value="pt">Português (PT)</option>
                </select>
              </label>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-[#E2E7DC] bg-[#F3F5EE]/50 px-5 py-3.5 dark:border-[#223D32] dark:bg-[#12271F]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full border border-[#E2E7DC] bg-white px-4 py-2 text-xs font-bold text-[#4B5B53]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-[#064E3B] px-5 py-2 text-xs font-extrabold text-white disabled:opacity-50"
              >
                {saving ? 'Saving…' : form.id ? 'Save User' : 'Create User'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
