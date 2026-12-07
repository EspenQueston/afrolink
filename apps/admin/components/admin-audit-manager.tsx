'use client';

import React, { useCallback, useEffect, useState } from 'react';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

interface AuditEntry {
  id: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  createdAt: string;
}

interface StaffMemberRow {
  userId: string;
  email: string | null;
  displayName: string | null;
  isBlocked: boolean;
  roles: Array<{ roleKey: string; expiresAt: string | null; active: boolean }>;
}

export function AdminAuditManager() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [staff, setStaff] = useState<StaffMemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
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
      const auditData = (await auditRes.json().catch(() => ({}))) as { items?: AuditEntry[]; message?: string };
      if (!auditRes.ok) {
        setError(auditData.message ?? `Erreur HTTP ${auditRes.status} (accès audit réservé admin).`);
      } else {
        setLogs(auditData.items ?? []);
      }
      if (rolesRes.ok) {
        const data = (await rolesRes.json().catch(() => ({}))) as { items?: StaffMemberRow[] };
        setStaff(data.items ?? []);
      }
    } catch {
      setError('Impossible de joindre /api/admin/audit.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Record<string, unknown> = {
      userId: userId.trim(),
      action
    };
    if (action !== 'offboard') {
      payload.roleKey = roleKey;
    }
    if (action === 'grant' && expiresDate) {
      payload.expiresAt = new Date(`${expiresDate}T23:59:59.000Z`).toISOString();
    }

    const res = await fetch('/api/admin/roles', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idem('adm-role')
      },
      body: JSON.stringify(payload)
    });
    const data = (await res.json()) as { message?: string; code?: string };
    if (res.ok) {
      setToast(
        action === 'offboard'
          ? 'Départ membre exécuté (rôles révoqués + compte bloqué) ✓'
          : `Rôle ${roleKey} (${action}) appliqué et audité ✓`
      );
      setUserId('');
      setExpiresDate('');
      await load();
    } else {
      setToast(data.message ?? 'Action refusée (UUID invalide ou dernier admin protégé).');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex items-center justify-between gap-2">
        <p className="font-bold text-[#5F6E66] dark:text-[#8FA49A]">
          {logs.length} entrée(s) d’audit · {staff.length} membre(s)
        </p>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="rounded-full border border-[#E2E7DC] bg-white px-3 py-1 text-[11px] font-bold text-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#34D399]"
        >
          {loading ? 'Chargement…' : 'Actualiser'}
        </button>
      </div>
      {error ? (
        <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 font-semibold text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </div>
      ) : null}
      {toast ? (
        <div className="rounded-xl bg-[#0B1F17] px-4 py-2 font-semibold text-[#F59E0B]">
          {toast}
        </div>
      ) : null}

      <form
        onSubmit={handleRole}
        className="grid gap-2.5 rounded-2xl border border-[#E2E7DC] bg-white p-4 sm:grid-cols-5"
      >
        <input
          required
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          placeholder="UUID collaborateur"
          className="rounded-xl border border-[#E2E7DC] px-3 py-2 font-mono text-[#0B1F17]"
        />
        <select
          value={action}
          onChange={(e) => setAction(e.target.value as typeof action)}
          className="rounded-xl border border-[#E2E7DC] bg-white px-2.5 py-2 font-semibold text-[#0B1F17]"
        >
          <option value="grant">Attribuer rôle</option>
          <option value="revoke">Révoquer rôle</option>
          <option value="offboard">Départ (Révoquer + Bloquer)</option>
        </select>
        <select
          disabled={action === 'offboard'}
          value={roleKey}
          onChange={(e) => setRoleKey(e.target.value as typeof roleKey)}
          className="rounded-xl border border-[#E2E7DC] bg-white px-2.5 py-2 text-[#0B1F17] disabled:opacity-40"
        >
          <option value="editor">editor (Catalogue/Guides)</option>
          <option value="verifier">verifier (KYB privé)</option>
          <option value="moderator">moderator (Avis/Signalements)</option>
          <option value="sales">sales (Leads/Crédits)</option>
          <option value="admin">admin (Complet)</option>
        </select>
        <input
          type="date"
          disabled={action !== 'grant'}
          value={expiresDate}
          onChange={(e) => setExpiresDate(e.target.value)}
          title="Expiration optionnelle (accès temporaire)"
          className="rounded-xl border border-[#E2E7DC] px-2.5 py-2 text-[#0B1F17] disabled:opacity-40"
        />
        <button
          type="submit"
          className="rounded-xl bg-[#064E3B] py-2 font-bold text-white transition hover:bg-[#053F30]"
        >
          Appliquer RBAC
        </button>
      </form>

      {staff.length > 0 ? (
        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-4">
          <h2 className="mb-2 text-sm font-extrabold text-[#0B1F17]">
            Équipe active ({staff.length})
          </h2>
          <ul className="divide-y divide-[#F3F5EE]">
            {staff.map((m) => (
              <li key={m.userId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <span className="font-mono font-bold text-[#0B1F17]">{m.userId.slice(0, 12)}</span>
                  {m.email ? <span className="ml-2 text-slate-500">{m.email}</span> : null}
                  {m.isBlocked ? (
                    <span className="ml-2 rounded-full bg-[#0B1F17] px-2 py-0.5 text-[10px] font-bold text-[#F59E0B]">
                      Bloqué
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {m.roles.map((r) => (
                    <span
                      key={r.roleKey}
                      className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#064E3B]"
                    >
                      {r.roleKey}
                      {r.expiresAt ? ` · exp ${r.expiresAt.slice(0, 10)}` : ''}
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="rounded-2xl border border-[#E2E7DC] bg-white p-4">
        <div className="flex items-center justify-between pb-2">
          <h2 className="text-sm font-extrabold text-[#0B1F17]">
            Journal d’audit append-only ({logs.length})
          </h2>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-lg border border-[#E2E7DC] px-2.5 py-1 font-bold text-[#0B1F17]"
          >
            Actualiser
          </button>
        </div>
        {logs.length === 0 ? (
          <p className="text-slate-500">Aucune entrée d’audit dans cette session.</p>
        ) : (
          <ul className="divide-y divide-[#F3F5EE]">
            {logs.slice(0, 25).map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <span className="font-mono font-bold text-[#064E3B]">{entry.action}</span>
                  <span className="ml-2 text-slate-500">
                    {entry.resourceType}:{entry.resourceId.slice(0, 12)}
                  </span>
                </div>
                <span className="text-[10px] text-slate-400">
                  {entry.actorRole} · {new Date(entry.createdAt).toLocaleTimeString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
