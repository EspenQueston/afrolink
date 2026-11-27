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

export function AdminAuditManager() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [userId, setUserId] = useState('');
  const [roleKey, setRoleKey] = useState<'editor' | 'verifier' | 'moderator' | 'sales' | 'admin'>('verifier');
  const [action, setAction] = useState<'grant' | 'revoke'>('grant');
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/audit', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { items?: AuditEntry[] };
      setLogs(data.items ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/roles', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idem('adm-role')
      },
      body: JSON.stringify({ userId: userId.trim(), roleKey, action })
    });
    const data = (await res.json()) as { message?: string };
    setToast(res.ok ? `Rôle ${roleKey} (${action}) appliqué et audité ✓` : data.message ?? 'UUID invalide ou accès refusé.');
    if (res.ok) {
      setUserId('');
      await load();
    }
  };

  return (
    <div className="space-y-4 text-xs">
      {toast ? (
        <div className="rounded-xl bg-slate-900 px-4 py-2 font-semibold text-emerald-300">
          {toast}
        </div>
      ) : null}

      <form
        onSubmit={handleRole}
        className="grid gap-2.5 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4"
      >
        <input
          required
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          placeholder="UUID utilisateur"
          className="rounded-lg border border-slate-300 px-3 py-2 font-mono"
        />
        <select
          value={roleKey}
          onChange={(e) => setRoleKey(e.target.value as typeof roleKey)}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
        >
          <option value="editor">editor</option>
          <option value="verifier">verifier</option>
          <option value="moderator">moderator</option>
          <option value="sales">sales</option>
          <option value="admin">admin</option>
        </select>
        <select
          value={action}
          onChange={(e) => setAction(e.target.value as 'grant' | 'revoke')}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
        >
          <option value="grant">Attribuer (grant)</option>
          <option value="revoke">Révoquer (revoke)</option>
        </select>
        <button type="submit" className="rounded-lg bg-slate-950 py-2 font-extrabold text-emerald-400">
          Appliquer RBAC
        </button>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between pb-2">
          <h2 className="text-sm font-extrabold text-slate-900">
            Journal d’audit append-only ({logs.length})
          </h2>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-lg border border-slate-200 px-2.5 py-1 font-bold text-slate-700"
          >
            Actualiser
          </button>
        </div>
        {logs.length === 0 ? (
          <p className="text-slate-500">Aucune entrée d’audit dans cette session.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {logs.slice(0, 25).map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <span className="font-mono font-bold text-emerald-900">{entry.action}</span>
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
