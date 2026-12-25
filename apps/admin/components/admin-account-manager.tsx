'use client';

import React, { useCallback, useEffect, useState } from 'react';

interface AdminAccountInfo {
  userId: string;
  email: string;
  displayName: string;
  phoneE164: string;
  preferredChannel: 'whatsapp' | 'wechat' | 'phone' | 'email';
  aal: string;
  staffRoles: string[];
  isAdmin: boolean;
  maxDevices: number;
}

interface AdminSessionRow {
  sid: string;
  deviceLabel: string;
  clientType: string;
  ipHint: string | null;
  lastSeenAt: string;
  isCurrent?: boolean;
}

interface TeamDeviceGroup {
  userId: string;
  email: string;
  displayName: string;
  roles: string[];
  maxDevices: number;
  sessions: AdminSessionRow[];
}

export function AdminAccountManager() {
  const [account, setAccount] = useState<AdminAccountInfo | null>(null);
  const [sessions, setSessions] = useState<AdminSessionRow[]>([]);
  const [teamDevices, setTeamDevices] = useState<TeamDeviceGroup[]>([]);
  const [displayName, setDisplayName] = useState('');
  const [phoneE164, setPhoneE164] = useState('');
  const [preferredChannel, setPreferredChannel] = useState<'whatsapp' | 'wechat' | 'phone' | 'email'>('email');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/account', { cache: 'no-store' });
      if (res.status === 401) {
        window.location.assign('/auth/sign-in');
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as {
        account?: AdminAccountInfo;
        sessions?: AdminSessionRow[];
        teamDevices?: TeamDeviceGroup[];
      };
      if (data.account) {
        setAccount(data.account);
        setDisplayName(data.account.displayName);
        setPhoneE164(data.account.phoneE164 ?? '');
        setPreferredChannel(data.account.preferredChannel ?? 'email');
      }
      setSessions(data.sessions ?? []);
      setTeamDevices(data.teamDevices ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/account', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: displayName.trim(),
          phoneE164: phoneE164.trim() || null,
          preferredChannel
        })
      });
      if (res.ok) {
        setToast('Profile updated ✓');
        await load();
      } else {
        setToast('Could not update profile.');
      }
    } finally {
      setSaving(false);
    }
  };

  const revokeSession = async (opts: {
    sessionId?: string;
    everywhere?: boolean;
    targetUserId?: string;
  }) => {
    const key = `${opts.targetUserId ?? 'self'}-${opts.sessionId ?? (opts.everywhere ? 'all' : '')}`;
    setBusyKey(key);
    try {
      const res = await fetch('/api/admin/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(opts)
      });
      if (!res.ok) {
        setToast('Action denied.');
        return;
      }
      const isSelfAll = Boolean(opts.everywhere && (!opts.targetUserId || opts.targetUserId === account?.userId));
      setToast(
        opts.everywhere
          ? 'All devices disconnected ✓'
          : 'Device disconnected ✓'
      );
      if (isSelfAll) {
        await fetch('/api/admin/auth/session', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ everywhere: true })
        }).catch(() => {});
        window.location.assign('/auth/sign-in');
      } else {
        await load();
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleSignOut = async () => {
    await fetch('/api/admin/auth/session', { method: 'DELETE' }).catch(() => {});
    window.location.assign('/auth/sign-in');
  };

  if (loading && !account) {
    return <p className="py-8 text-center text-xs text-[#5F6E66]">Loading account…</p>;
  }

  const maxDevices = account?.maxDevices ?? 2;
  const totalTeamDevices = teamDevices.reduce((sum, g) => sum + g.sessions.length, 0);

  return (
    <div className="max-w-4xl space-y-5 text-xs">
      {toast ? (
        <div className="rounded-xl bg-[#0B1F17] px-4 py-2 font-semibold text-[#F59E0B]">{toast}</div>
      ) : null}

      {/* Identity & Role Summary */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white p-5 dark:border-[#223D32] dark:bg-[#12271F]">
        <div className="flex items-center gap-3.5">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#064E3B] text-base font-black text-[#F59E0B]">
            {(account?.displayName ?? 'AL').slice(0, 2).toUpperCase()}
          </span>
          <div>
            <p className="text-base font-black text-[#0B1F17] dark:text-white">
              {account?.displayName ?? 'AfroLink Admin'}
            </p>
            <p className="font-mono text-[11px] text-[#5F6E66] dark:text-[#8FA49A]">
              {account?.email}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-[#064E3B]/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#064E3B] dark:text-[#34D399]">
                MFA {account?.aal?.toUpperCase() ?? 'AAL2'} · Verified
              </span>
              {(account?.staffRoles ?? []).map((role) => (
                <span
                  key={role}
                  className="rounded-full bg-[#F59E0B]/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#92400E] dark:text-[#F59E0B]"
                >
                  {role}
                </span>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="rounded-xl border border-[#E2E7DC] bg-white px-4 py-2 font-extrabold text-[#B91C1C] transition hover:bg-red-50 dark:border-[#223D32] dark:bg-[#091812] dark:hover:bg-red-950/30"
        >
          Sign Out
        </button>
      </div>

      {/* Edit Profile Form */}
      <form
        onSubmit={handleSave}
        className="space-y-3 rounded-2xl border border-[#E2E7DC] bg-white p-5 dark:border-[#223D32] dark:bg-[#12271F]"
      >
        <h2 className="text-sm font-black text-[#0B1F17] dark:text-white">Administrator Profile</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">
              Display Name
            </label>
            <input
              required
              minLength={2}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 py-2 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">
              Contact Phone (with country code)
            </label>
            <input
              value={phoneE164}
              onChange={(e) => setPhoneE164(e.target.value)}
              placeholder="+86 / +225…"
              className="mt-1 w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 py-2 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">
              Preferred Alert Channel
            </label>
            <select
              value={preferredChannel}
              onChange={(e) => setPreferredChannel(e.target.value as typeof preferredChannel)}
              className="mt-1 w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 py-2 font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            >
              <option value="email">Email</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="wechat">WeChat</option>
              <option value="phone">Phone</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">
              Device Quota
            </label>
            <div className="mt-1 flex h-[34px] items-center rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/40 px-3 font-extrabold text-[#064E3B] dark:border-[#223D32] dark:bg-[#091812]/50 dark:text-[#34D399]">
              {sessions.length} / {maxDevices} active devices
            </div>
          </div>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-[#064E3B] px-5 py-2.5 font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-60"
        >
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </form>

      {/* Own Active Connected Devices (quota 2 for staff, 3 for admin) */}
      <div className="space-y-3 rounded-2xl border border-[#E2E7DC] bg-white p-5 dark:border-[#223D32] dark:bg-[#12271F]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-black text-[#0B1F17] dark:text-white">
              My Connected Devices
            </h2>
            <span className="rounded-full bg-[#064E3B]/10 px-2.5 py-0.5 text-[10px] font-extrabold text-[#064E3B] dark:bg-[#10B981]/15 dark:text-[#34D399]">
              {sessions.length} / {maxDevices}
            </span>
          </div>
          <button
            type="button"
            disabled={busyKey === 'self-all'}
            onClick={() => void revokeSession({ everywhere: true })}
            className="rounded-lg border border-red-200 px-3 py-1 text-[11px] font-bold text-[#B91C1C] hover:bg-red-50 disabled:opacity-50 dark:border-red-900/50 dark:hover:bg-red-950/30"
          >
            Disconnect All
          </button>
        </div>

        {sessions.length === 0 ? (
          <p className="text-[#5F6E66] dark:text-[#8FA49A]">No tracked devices.</p>
        ) : (
          <div className="divide-y divide-[#F3F5EE] dark:divide-[#223D32]">
            {sessions.map((s) => (
              <div key={s.sid} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="font-bold text-[#0B1F17] dark:text-white">
                    {s.deviceLabel}{' '}
                    {s.isCurrent ? (
                      <span className="ml-1 rounded-full bg-[#064E3B]/15 px-2 py-0.5 text-[10px] font-extrabold text-[#064E3B] dark:text-[#34D399]">
                        Current
                      </span>
                    ) : null}
                  </p>
                  <p className="text-[10.5px] text-[#5F6E66] dark:text-[#8FA49A]">
                    {s.ipHint ?? 'Local'} · Last active {s.lastSeenAt.slice(0, 16).replace('T', ' ')}
                  </p>
                </div>
                {!s.isCurrent ? (
                  <button
                    type="button"
                    disabled={busyKey === `self-${s.sid}`}
                    onClick={() => void revokeSession({ sessionId: s.sid })}
                    className="rounded-lg border border-red-200 px-3 py-1 text-[11px] font-bold text-[#B91C1C] hover:bg-red-50 disabled:opacity-50 dark:border-red-900/40"
                  >
                    Disconnect
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Administrator-only Global Team Connected Devices Control */}
      {account?.isAdmin ? (
        <div className="space-y-3 rounded-2xl border border-[#E2E7DC] border-t-[3px] border-t-[#F59E0B] bg-white p-5 dark:border-[#223D32] dark:bg-[#12271F]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-black text-[#0B1F17] dark:text-white">
                All Team Connected Devices
              </h2>
              <span className="rounded-full bg-[#F59E0B]/20 px-2.5 py-0.5 text-[10px] font-black text-[#92400E] dark:text-[#F59E0B]">
                {totalTeamDevices} active
              </span>
            </div>
            <button
              type="button"
              onClick={() => void load()}
              className="rounded-lg border border-[#E2E7DC] px-3 py-1 text-[11px] font-bold text-[#0B1F17] hover:bg-[#F3F5EE] dark:border-[#223D32] dark:text-white dark:hover:bg-[#091812]"
            >
              ↻ Refresh
            </button>
          </div>

          {teamDevices.length === 0 ? (
            <p className="text-[#5F6E66] dark:text-[#8FA49A]">No active staff devices.</p>
          ) : (
            <div className="space-y-3">
              {teamDevices.map((member) => (
                <div
                  key={member.userId}
                  className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/50 p-3.5 dark:border-[#223D32] dark:bg-[#091812]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E7DC] pb-2.5 dark:border-[#223D32]">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-black text-[#0B1F17] dark:text-white">
                          {member.displayName}
                        </span>
                        {member.roles.map((r) => (
                          <span
                            key={r}
                            className="rounded-full bg-[#064E3B]/15 px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#064E3B] dark:text-[#34D399]"
                          >
                            {r}
                          </span>
                        ))}
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-[#5F6E66] dark:bg-[#12271F] dark:text-[#9EB3A9]">
                          {member.sessions.length} / {member.maxDevices}
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono text-[10.5px] text-[#5F6E66] dark:text-[#8FA49A]">
                        {member.email}
                      </p>
                    </div>
                    {member.userId !== account.userId ? (
                      <button
                        type="button"
                        disabled={busyKey === `${member.userId}-all`}
                        onClick={() =>
                          void revokeSession({ targetUserId: member.userId, everywhere: true })
                        }
                        className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-[10.5px] font-bold text-[#B91C1C] hover:bg-red-50 dark:border-red-900/40 dark:bg-[#12271F]"
                      >
                        Disconnect All
                      </button>
                    ) : null}
                  </div>

                  <div className="mt-2 divide-y divide-[#E2E7DC]/70 dark:divide-[#1D352B]">
                    {member.sessions.map((s) => (
                      <div key={s.sid} className="flex items-center justify-between gap-2 py-2">
                        <div>
                          <p className="font-bold text-[#0B1F17] dark:text-white">
                            {s.deviceLabel}
                            {s.isCurrent ? (
                              <span className="ml-1.5 rounded-full bg-[#064E3B] px-2 py-0.5 text-[9.5px] font-extrabold text-white">
                                This device
                              </span>
                            ) : null}
                          </p>
                          <p className="text-[10px] text-[#5F6E66] dark:text-[#8FA49A]">
                            {s.ipHint ?? 'Local'} · Active {s.lastSeenAt.slice(0, 16).replace('T', ' ')}
                          </p>
                        </div>
                        {!s.isCurrent ? (
                          <button
                            type="button"
                            disabled={busyKey === `${member.userId}-${s.sid}`}
                            onClick={() =>
                              void revokeSession({ targetUserId: member.userId, sessionId: s.sid })
                            }
                            className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-[10.5px] font-bold text-[#B91C1C] hover:bg-red-50 disabled:opacity-50 dark:border-red-900/40 dark:bg-[#12271F]"
                          >
                            Disconnect
                          </button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
