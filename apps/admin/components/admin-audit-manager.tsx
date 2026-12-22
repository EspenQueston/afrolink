'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

interface AuditEntry {
  id: string;
  actorId?: string | null;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  beforeRedacted?: Record<string, unknown> | null;
  afterRedacted?: Record<string, unknown> | null;
  createdAt: string;
}

interface StaffMemberRow {
  userId: string;
  email: string | null;
  displayName: string | null;
  isBlocked: boolean;
  roles: Array<{ roleKey: string; expiresAt: string | null; active: boolean }>;
}

type AuditCategory = 'all' | 'security' | 'routing' | 'moderation' | 'finance' | 'content';

const ACTION_META: Record<string, { label: string; category: Exclude<AuditCategory, 'all'> }> = {
  'request.auto_assigned': { label: 'Auto-Assigned Quote', category: 'routing' },
  'request.routing_ambiguous': { label: 'Routing Ambiguity Flagged', category: 'routing' },
  'request.assigned': { label: 'Manual Partner Assignment', category: 'routing' },
  'request.invalidated_and_refunded': { label: 'Quote Invalidated & Refunded', category: 'finance' },
  'routing.mode_changed': { label: 'Lead Routing Mode Changed', category: 'routing' },
  'chat.reported': { label: 'Chat Conversation Reported', category: 'moderation' },
  'chat.moderation_inspected': { label: 'Break-Glass Chat Inspected', category: 'security' },
  'chat.frozen': { label: 'Chat Thread Frozen', category: 'moderation' },
  'chat.unfrozen': { label: 'Chat Thread Reopened', category: 'moderation' },
  'moderation.review_replied': { label: 'Official Reply Published', category: 'moderation' },
  'review.partner_replied': { label: 'Partner Replied to Review', category: 'moderation' },
  'verification.decided': { label: 'KYB Decision Recorded', category: 'security' },
  'verification.document_uploaded': { label: 'KYB Document Uploaded', category: 'security' },
  'verification.document_rejected': { label: 'KYB Document Rejected', category: 'security' },
  'verification.document_signed_url_issued': { label: 'Private KYB Doc Viewed', category: 'security' },
  'rbac.staff_offboarded': { label: 'Staff Member Offboarded', category: 'security' },
  'auth.session_revoked': { label: 'Session Revoked', category: 'security' },
  'account.profile_updated': { label: 'Admin Profile Updated', category: 'security' },
  'account.deleted_and_anonymized': { label: 'Account Deleted & Anonymized', category: 'security' },
  'account.data_exported': { label: 'Account Data Exported', category: 'security' },
  'user.created': { label: 'User Created', category: 'security' },
  'user.anonymized': { label: 'User Anonymized', category: 'security' },
  'credits.topup': { label: 'Partner Credits Top-up', category: 'finance' },
  'partner_subscription.requested': { label: 'Partner Plan Requested', category: 'finance' },
  'partner_subscription.status_updated': { label: 'Partner Plan Status Updated', category: 'finance' },
  'platform_payment_config.updated': { label: 'Payment QR Config Updated', category: 'finance' },
  'booking.created': { label: 'Direct Booking Created', category: 'content' },
  'booking.status_updated': { label: 'Booking Status Updated', category: 'content' },
  'listing.created': { label: 'Place Created', category: 'content' },
  'listing.updated': { label: 'Place Updated', category: 'content' },
  'guide.updated': { label: 'Guide Updated', category: 'content' },
  'platform_announcement.published': { label: 'Platform Update Published', category: 'content' },
  'maintenance.scheduled_jobs_ran': { label: 'Scheduled Jobs Executed', category: 'routing' }
};

function classifyAction(action: string): { label: string; category: Exclude<AuditCategory, 'all'> } {
  const known = ACTION_META[action];
  if (known) return known;
  if (action.startsWith('rbac.') || action.startsWith('auth.') || action.startsWith('verification.')) {
    return { label: action.replace(/[._]/g, ' '), category: 'security' };
  }
  if (action.startsWith('request.') || action.startsWith('routing.')) {
    return { label: action.replace(/[._]/g, ' '), category: 'routing' };
  }
  if (action.startsWith('chat.') || action.startsWith('moderation.') || action.startsWith('review.')) {
    return { label: action.replace(/[._]/g, ' '), category: 'moderation' };
  }
  if (action.startsWith('credits.') || action.startsWith('partner_subscription.')) {
    return { label: action.replace(/[._]/g, ' '), category: 'finance' };
  }
  return { label: action.replace(/[._]/g, ' '), category: 'content' };
}

export function AdminAuditManager() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [staff, setStaff] = useState<StaffMemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<AuditCategory>('all');
  const [period, setPeriod] = useState<'all' | '24h' | '7d' | '30d'>('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Staff RBAC quick form
  const [userId, setUserId] = useState('');
  const [roleKey, setRoleKey] = useState<'editor' | 'verifier' | 'moderator' | 'sales' | 'admin'>('verifier');
  const [action, setAction] = useState<'grant' | 'revoke' | 'offboard'>('grant');
  const [expiresDate, setExpiresDate] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [auditRes, rolesRes] = await Promise.all([
        fetch('/api/admin/audit', { cache: 'no-store' }),
        fetch('/api/admin/roles', { cache: 'no-store' })
      ]);
      const auditData = (await auditRes.json().catch(() => ({}))) as {
        items?: AuditEntry[];
        message?: string;
      };
      if (!auditRes.ok) {
        setError(auditData.message ?? `HTTP ${auditRes.status} (admin audit access required).`);
      } else {
        setLogs(auditData.items ?? []);
      }
      if (rolesRes.ok) {
        const data = (await rolesRes.json().catch(() => ({}))) as { items?: StaffMemberRow[] };
        setStaff(data.items ?? []);
      }
    } catch {
      setError('Unable to reach /api/admin/audit.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredLogs = useMemo(() => {
    const now = Date.now();
    const cutoff =
      period === '24h'
        ? now - 24 * 3600_000
        : period === '7d'
          ? now - 7 * 24 * 3600_000
          : period === '30d'
            ? now - 30 * 24 * 3600_000
            : 0;
    const q = search.trim().toLowerCase();

    return logs.filter((entry) => {
      const meta = classifyAction(entry.action);
      if (category !== 'all' && meta.category !== category) return false;
      if (cutoff > 0 && Date.parse(entry.createdAt) < cutoff) return false;
      if (q) {
        const hay = `${meta.label} ${entry.action} ${entry.actorRole} ${entry.resourceType} ${entry.resourceId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, category, period, search]);

  const exportCsv = () => {
    const header = 'Timestamp,Category,Action,Label,ActorRole,ResourceType,ResourceId\n';
    const rows = filteredLogs
      .map((l) => {
        const m = classifyAction(l.action);
        return [l.createdAt, m.category, l.action, `"${m.label}"`, l.actorRole, l.resourceType, l.resourceId].join(',');
      })
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `afrolink-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Record<string, unknown> = { userId: userId.trim(), action };
    if (action !== 'offboard') payload.roleKey = roleKey;
    if (action === 'grant' && expiresDate) {
      payload.expiresAt = new Date(`${expiresDate}T23:59:59.000Z`).toISOString();
    }

    const res = await fetch('/api/admin/roles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idem('adm-role') },
      body: JSON.stringify(payload)
    });
    const data = (await res.json()) as { message?: string };
    if (res.ok) {
      setToast(
        action === 'offboard'
          ? 'Staff member offboarded (roles revoked + blocked) ✓'
          : `Role ${roleKey} (${action}) applied & logged ✓`
      );
      setUserId('');
      setExpiresDate('');
      await load();
    } else {
      setToast(data.message ?? 'Action refused (invalid UUID or last admin protected).');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Filter & Export Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#E2E7DC] bg-white p-3.5 dark:border-[#223D32] dark:bg-[#12271F]">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { k: 'all', label: `All (${logs.length})` },
              { k: 'security', label: 'Security' },
              { k: 'routing', label: 'Routing' },
              { k: 'moderation', label: 'Moderation' },
              { k: 'finance', label: 'Finance' },
              { k: 'content', label: 'Content' }
            ] as const
          ).map((c) => (
            <button
              key={c.k}
              type="button"
              onClick={() => setCategory(c.k)}
              className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                category === c.k
                  ? 'bg-[#064E3B] text-white'
                  : 'border border-[#E2E7DC] bg-[#F3F5EE]/70 text-[#0B1F17] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-white'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search action, role, ID…"
            className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 py-1.5 text-xs text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          />
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as typeof period)}
            className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-2.5 py-1.5 font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          >
            <option value="all">All time</option>
            <option value="24h">Last 24h</option>
            <option value="7d">Last 7d</option>
            <option value="30d">Last 30d</option>
          </select>
          <button
            type="button"
            onClick={exportCsv}
            className="rounded-xl border border-[#E2E7DC] bg-white px-3 py-1.5 font-bold text-[#0B1F17] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="rounded-xl bg-[#064E3B] px-3 py-1.5 font-bold text-white"
          >
            {loading ? '…' : 'Refresh'}
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 font-semibold text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </div>
      ) : null}

      {toast ? (
        <div className="rounded-xl bg-[#0B1F17] px-4 py-2 font-semibold text-[#F59E0B]">{toast}</div>
      ) : null}

      {/* Readable Audit Timeline */}
      <div className="overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white dark:border-[#223D32] dark:bg-[#12271F]">
        {filteredLogs.length === 0 ? (
          <p className="p-8 text-center text-[#5F6E66] dark:text-[#8FA49A]">
            No audit events match the current filter.
          </p>
        ) : (
          <div className="divide-y divide-[#F3F5EE] dark:divide-[#223D32]">
            {filteredLogs.slice(0, 80).map((entry) => {
              const meta = classifyAction(entry.action);
              const isOpen = expandedId === entry.id;
              const badgeTone =
                meta.category === 'security' || meta.category === 'moderation'
                  ? 'bg-[#0B1F17] text-[#F59E0B]'
                  : meta.category === 'routing' || meta.category === 'finance'
                    ? 'bg-[#064E3B] text-white'
                    : 'bg-[#F3F5EE] text-[#0B1F17] dark:bg-[#091812] dark:text-[#34D399]';

              return (
                <div key={entry.id} className="px-4 py-3 transition hover:bg-[#F3F5EE]/50 dark:hover:bg-[#091812]/60">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : entry.id)}
                    className="flex w-full flex-wrap items-center justify-between gap-2 text-left"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${badgeTone}`}>
                        {meta.category}
                      </span>
                      <span className="truncate font-extrabold text-[#0B1F17] dark:text-white">
                        {meta.label}
                      </span>
                      <span className="hidden font-mono text-[10px] text-[#5F6E66] dark:text-[#8FA49A] sm:inline">
                        {entry.resourceType} · {entry.resourceId.slice(0, 10)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                      <span className="rounded-md bg-[#F3F5EE] px-2 py-0.5 font-bold text-[#064E3B] dark:bg-[#091812] dark:text-[#34D399]">
                        {entry.actorRole}
                      </span>
                      <span className="font-mono">{entry.createdAt.slice(0, 16).replace('T', ' ')}</span>
                      <span>{isOpen ? '▴' : '▾'}</span>
                    </div>
                  </button>
                  {isOpen ? (
                    <div className="mt-2.5 grid gap-2 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-3 font-mono text-[11px] dark:border-[#223D32] dark:bg-[#091812] sm:grid-cols-2">
                      <div>
                        <p className="font-sans text-[10px] font-extrabold uppercase text-[#5F6E66]">
                          Technical Key & Resource
                        </p>
                        <p className="mt-0.5 text-[#0B1F17] dark:text-white">{entry.action}</p>
                        <p className="text-[#5F6E66] dark:text-[#8FA49A]">
                          {entry.resourceType}: {entry.resourceId}
                        </p>
                      </div>
                      <div>
                        <p className="font-sans text-[10px] font-extrabold uppercase text-[#5F6E66]">
                          Details (Before / After)
                        </p>
                        <pre className="mt-0.5 max-h-28 overflow-auto whitespace-pre-wrap text-[10px] text-[#0B1F17] dark:text-[#C2D1C9]">
                          {JSON.stringify(
                            { before: entry.beforeRedacted ?? undefined, after: entry.afterRedacted ?? undefined },
                            null,
                            2
                          )}
                        </pre>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Staff RBAC Quick Action */}
      <form
        onSubmit={handleRole}
        className="grid gap-2.5 rounded-2xl border border-[#E2E7DC] bg-white p-4 dark:border-[#223D32] dark:bg-[#12271F] sm:grid-cols-5"
      >
        <p className="font-extrabold text-[#0B1F17] dark:text-white sm:col-span-5">
          Staff RBAC Quick Controls ({staff.length} staff)
        </p>
        <input
          required
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          placeholder="Staff user UUID"
          className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 py-2 font-mono text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
        />
        <select
          value={action}
          onChange={(e) => setAction(e.target.value as typeof action)}
          className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-2.5 py-2 font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
        >
          <option value="grant">Grant role</option>
          <option value="revoke">Revoke role</option>
          <option value="offboard">Offboard (Revoke + Block)</option>
        </select>
        <select
          disabled={action === 'offboard'}
          value={roleKey}
          onChange={(e) => setRoleKey(e.target.value as typeof roleKey)}
          className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-2.5 py-2 text-[#0B1F17] disabled:opacity-40 dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
        >
          <option value="editor">editor (Places / Guides)</option>
          <option value="verifier">verifier (KYB)</option>
          <option value="moderator">moderator (Reviews / Reports)</option>
          <option value="sales">sales (Requests / Credits)</option>
          <option value="admin">admin (Full access)</option>
        </select>
        <input
          type="date"
          disabled={action !== 'grant'}
          value={expiresDate}
          onChange={(e) => setExpiresDate(e.target.value)}
          className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 py-2 text-[#0B1F17] disabled:opacity-40 dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
        />
        <button
          type="submit"
          className="rounded-xl bg-[#064E3B] py-2 font-extrabold text-white transition hover:bg-[#053F30]"
        >
          Apply
        </button>
      </form>
    </div>
  );
}
