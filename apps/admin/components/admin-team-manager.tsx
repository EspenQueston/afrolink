'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

type StaffRole = 'admin' | 'verifier' | 'moderator' | 'editor' | 'sales';

interface StaffMemberRow {
  userId: string;
  email: string | null;
  displayName: string | null;
  isBlocked: boolean;
  roles: Array<{ roleKey: StaffRole; expiresAt: string | null; active: boolean }>;
}

interface DirectoryUserOption {
  id: string;
  email: string;
  displayName: string;
  isBlocked: boolean;
}

interface AuditEntry {
  id: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  createdAt: string;
}

const ROLE_DESCRIPTIONS: ReadonlyArray<{ key: StaffRole; title: string; scope: string }> = [
  { key: 'admin', title: 'Admin', scope: 'Full catalog, users, team RBAC, billing & audit' },
  { key: 'verifier', title: 'KYB Verifier', scope: 'Review business proofs, claims & verification badges' },
  { key: 'moderator', title: 'Moderator', scope: 'Moderate buyer reviews, abuse reports & suspensions' },
  { key: 'editor', title: 'Catalog Editor', scope: 'Create & translate places, markets and SEO guides' },
  { key: 'sales', title: 'Partner Ops', scope: 'Assign qualified leads, partner credits & campaigns' }
];

export function AdminTeamManager() {
  const searchParams = useSearchParams();
  const [staff, setStaff] = useState<StaffMemberRow[]>([]);
  const [directoryUsers, setDirectoryUsers] = useState<DirectoryUserOption[]>([]);
  const [recentLogs, setRecentLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(searchParams.get('add') === '1');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [roleKey, setRoleKey] = useState<StaffRole>('verifier');
  const [expiresDate, setExpiresDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toast, setToast] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const notify = (text: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ tone, text });
    setTimeout(() => setToast((cur) => (cur?.text === text ? null : cur)), 4000);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rolesRes, usersRes, auditRes] = await Promise.all([
        fetch('/api/admin/roles', { cache: 'no-store' }),
        fetch('/api/admin/users?limit=100', { cache: 'no-store' }),
        fetch('/api/admin/audit?limit=8', { cache: 'no-store' })
      ]);
      if (rolesRes.ok) {
        const d = (await rolesRes.json()) as { items?: StaffMemberRow[] };
        setStaff(d.items ?? []);
      }
      if (usersRes.ok) {
        const d = (await usersRes.json()) as { items?: DirectoryUserOption[] };
        setDirectoryUsers((d.items ?? []).filter((u) => !u.isBlocked));
      }
      if (auditRes.ok) {
        const d = (await auditRes.json()) as { items?: AuditEntry[] };
        setRecentLogs((d.items ?? []).slice(0, 6));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const stats = useMemo(() => {
    const activeMembers = staff.filter((m) => !m.isBlocked && m.roles.some((r) => r.active));
    const admins = activeMembers.filter((m) => m.roles.some((r) => r.roleKey === 'admin' && r.active));
    const ops = activeMembers.filter((m) =>
      m.roles.some((r) => r.roleKey !== 'admin' && r.active)
    );
    const offboarded = staff.filter((m) => m.isBlocked);
    return {
      total: activeMembers.length,
      admins: admins.length,
      ops: ops.length,
      offboarded: offboarded.length
    };
  }, [staff]);

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId.trim()) return;
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        userId: selectedUserId.trim(),
        roleKey,
        action: 'grant'
      };
      if (expiresDate) {
        payload.expiresAt = new Date(`${expiresDate}T23:59:59.000Z`).toISOString();
      }
      const res = await fetch('/api/admin/roles', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('team-grant')
        },
        body: JSON.stringify(payload)
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        notify(data.message ?? 'Grant denied (check UUID or permissions).', 'err');
        return;
      }
      setModalOpen(false);
      setSelectedUserId('');
      setExpiresDate('');
      notify(`Role "${roleKey}" granted & audited.`);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleRoleAction = async (
    userId: string,
    action: 'revoke' | 'offboard',
    targetRole?: StaffRole
  ) => {
    if (
      action === 'offboard' &&
      typeof window !== 'undefined' &&
      !window.confirm('Offboard this staff member? All roles will be revoked and account blocked.')
    ) {
      return;
    }
    setBusyKey(`${userId}-${action}-${targetRole ?? ''}`);
    try {
      const res = await fetch('/api/admin/roles', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem(`team-${action}`)
        },
        body: JSON.stringify({
          userId,
          action,
          ...(targetRole ? { roleKey: targetRole } : {})
        })
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        notify(data.message ?? 'Action denied (last active admin is protected).', 'err');
        return;
      }
      notify(action === 'offboard' ? 'Member offboarded.' : `Role "${targetRole}" revoked.`);
      await load();
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">
            Team Management
          </h1>
          <p className="mt-0.5 text-xs font-medium text-[#5F6E66] dark:text-[#8FA49A]">
            Scoped RBAC roles, time-bound access, instant offboarding, and MFA AAL2 enforcement.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="rounded-full bg-[#064E3B] px-3.5 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-[#053F30]"
          >
            + Add Member
          </button>
          <Link
            href="/audit"
            className="rounded-full border border-[#0B1F17]/20 bg-white px-3.5 py-1.5 text-[11px] font-extrabold text-[#0B1F17] transition hover:border-[#064E3B] hover:text-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
          >
            Full Audit Trail →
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
            <span className="truncate text-[11px] font-bold text-white/85">Active Staff</span>
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/15 text-[#F59E0B]">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-3 w-3" aria-hidden>
                <path d="M5 11 11 5M6 5h5v5" />
              </svg>
            </span>
          </div>
          <p className="mt-1.5 text-2xl font-black leading-none tracking-tight">{stats.total}</p>
        </div>

        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3.5 dark:border-[#223D32] dark:bg-[#12271F]">
          <span className="text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">Administrators</span>
          <p className="mt-1.5 text-2xl font-black leading-none tracking-tight text-[#064E3B] dark:text-[#34D399]">
            {stats.admins}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3.5 dark:border-[#223D32] dark:bg-[#12271F]">
          <span className="text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">Ops & Moderation</span>
          <p className="mt-1.5 text-2xl font-black leading-none tracking-tight text-[#0B1F17] dark:text-white">{stats.ops}</p>
        </div>

        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3.5 dark:border-[#223D32] dark:bg-[#12271F]">
          <span className="text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">Offboarded</span>
          <p className="mt-1.5 text-2xl font-black leading-none tracking-tight text-[#F59E0B]">{stats.offboarded}</p>
        </div>
      </div>

      {/* Fernly 2-Column Main Area: Team Collaboration Roster + Role Matrix & Activity */}
      <div className="grid gap-4 lg:grid-cols-[1.45fr_0.95fr]">
        {/* Team Collaboration Roster */}
        <section className="rounded-3xl border border-[#E2E7DC] bg-white p-5 dark:border-[#223D32] dark:bg-[#12271F]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-black text-[#0B1F17] dark:text-white">
              Team Collaboration Roster
            </h2>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="rounded-full border border-[#E2E7DC] px-3 py-1 text-[11px] font-extrabold text-[#0B1F17] hover:border-[#064E3B] hover:text-[#064E3B] dark:border-[#223D32] dark:text-white"
            >
              + Add Member
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            {loading ? (
              <p className="py-6 text-center text-xs font-semibold text-[#5F6E66]">Loading team…</p>
            ) : staff.length === 0 ? (
              <p className="py-6 text-center text-xs font-semibold text-[#5F6E66]">
                No staff members configured yet.
              </p>
            ) : (
              staff.map((m) => {
                const name = m.displayName || m.email || m.userId.slice(0, 8);
                const initials = name.slice(0, 2).toUpperCase();
                return (
                  <div
                    key={m.userId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/50 p-3.5 dark:border-[#223D32] dark:bg-[#091812]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#064E3B] text-xs font-black text-[#F59E0B]">
                        {initials}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-black text-[#0B1F17] dark:text-white">
                          {name}
                        </p>
                        <p className="truncate font-mono text-[10px] text-[#5F6E66] dark:text-[#8FA49A]">
                          {m.email ?? m.userId}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {m.roles.length === 0 ? (
                            <span className="rounded-full bg-[#F3F5EE] px-2 py-0.5 text-[10px] font-bold text-[#5F6E66]">
                              No active roles
                            </span>
                          ) : (
                            m.roles.map((r) => (
                              <span
                                key={r.roleKey}
                                className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[10px] font-extrabold text-[#064E3B] dark:bg-[#064E3B]/40 dark:text-[#34D399]"
                              >
                                <span>{r.roleKey}</span>
                                {r.expiresAt ? (
                                  <span className="opacity-70">· {r.expiresAt.slice(0, 10)}</span>
                                ) : null}
                                <button
                                  type="button"
                                  disabled={busyKey === `${m.userId}-revoke-${r.roleKey}`}
                                  onClick={() => void handleRoleAction(m.userId, 'revoke', r.roleKey)}
                                  title={`Revoke ${r.roleKey}`}
                                  className="ml-0.5 rounded-full px-1 hover:bg-[#064E3B] hover:text-white"
                                >
                                  ×
                                </button>
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                          m.isBlocked
                            ? 'bg-[#FEF3C7] text-[#92400E]'
                            : 'bg-[#064E3B] text-white'
                        }`}
                      >
                        {m.isBlocked ? 'Offboarded' : 'Active'}
                      </span>
                      {!m.isBlocked ? (
                        <button
                          type="button"
                          disabled={busyKey === `${m.userId}-offboard-`}
                          onClick={() => void handleRoleAction(m.userId, 'offboard')}
                          className="rounded-full border border-[#E2E7DC] bg-white px-2.5 py-1 text-[10px] font-bold text-[#5F6E66] hover:border-red-400 hover:text-red-600 dark:border-[#223D32] dark:bg-[#12271F]"
                        >
                          Offboard
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right Column: Scoped Role Matrix + Recent Staff Activity */}
        <div className="space-y-4">
          <section className="rounded-3xl border border-[#E2E7DC] bg-white p-5 dark:border-[#223D32] dark:bg-[#12271F]">
            <h2 className="text-sm font-black text-[#0B1F17] dark:text-white">
              RBAC Roles & Scope
            </h2>
            <div className="mt-3 space-y-2">
              {ROLE_DESCRIPTIONS.map((r) => (
                <div
                  key={r.key}
                  className="rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/60 px-3 py-2.5 dark:border-[#223D32] dark:bg-[#091812]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-[#064E3B] dark:text-[#34D399]">
                      {r.title}
                    </span>
                    <span className="font-mono text-[10px] font-bold text-[#5F6E66]">{r.key}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] font-medium text-[#4B5B53] dark:text-[#C2D1C9]">
                    {r.scope}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-[#E2E7DC] bg-white p-5 dark:border-[#223D32] dark:bg-[#12271F]">
            <h2 className="text-sm font-black text-[#0B1F17] dark:text-white">
              Recent Staff Activity
            </h2>
            <div className="mt-3 space-y-2">
              {recentLogs.length === 0 ? (
                <p className="text-xs text-[#5F6E66]">No recent staff actions.</p>
              ) : (
                recentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#F3F5EE]/60 px-3 py-2 text-[11px] dark:bg-[#091812]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-extrabold text-[#0B1F17] dark:text-white">
                        {log.action}
                      </p>
                      <p className="truncate text-[10px] text-[#5F6E66] dark:text-[#8FA49A]">
                        {log.actorRole} · {log.resourceType}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-[#5F6E66]">
                      {log.createdAt.slice(11, 16)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Add Member / Grant Role Modal */}
      {modalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F17]/70 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleGrant}
            className="w-full max-w-md overflow-hidden rounded-3xl border border-[#E2E7DC] bg-white shadow-2xl dark:border-[#223D32] dark:bg-[#0B1F17]"
          >
            <div className="flex items-center justify-between bg-[#064E3B] px-5 py-4 text-white">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#F59E0B]">
                  Team RBAC
                </p>
                <h2 className="text-base font-black">Add Team Member / Grant Role</h2>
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
              {directoryUsers.length > 0 ? (
                <label className="block space-y-1">
                  <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                    Select Existing User
                  </span>
                  <select
                    value={directoryUsers.some((u) => u.id === selectedUserId) ? selectedUserId : ''}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                  >
                    <option value="">Choose from Users directory…</option>
                    {directoryUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.displayName} ({u.email || u.id.slice(0, 8)})
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              <label className="block space-y-1">
                <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                  Or Enter User UUID *
                </span>
                <input
                  required
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                  className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-mono text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Staff Role *</span>
                <select
                  value={roleKey}
                  onChange={(e) => setRoleKey(e.target.value as StaffRole)}
                  className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                >
                  {ROLE_DESCRIPTIONS.map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.title} ({r.key})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                  Access Expiry Date (optional)
                </span>
                <input
                  type="date"
                  value={expiresDate}
                  onChange={(e) => setExpiresDate(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-mono text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                />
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
                {saving ? 'Granting…' : 'Grant Role'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
