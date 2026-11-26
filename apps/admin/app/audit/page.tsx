import React from 'react';
import { ROLE_PERMISSION_MATRIX } from '@afrolink/auth';

export default function AdminAuditAndRbacPage() {
  const entries = Object.entries(ROLE_PERMISSION_MATRIX);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Matrice Rôles / Permissions & Piste d’Audit Append-Only
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          La table <code>public.audit_logs</code> révoque <code>UPDATE</code>, <code>DELETE</code> et{' '}
          <code>TRUNCATE</code> pour tous les rôles applicatifs.
        </p>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Rôle interne</th>
              <th className="px-4 py-3">Permissions granulaires accordées</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {entries.map(([role, permissions]) => (
              <tr key={role}>
                <td className="px-4 py-3 font-mono font-bold text-slate-900">{role}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1.5">
                    {permissions.map((perm) => (
                      <span
                        key={perm}
                        className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-800"
                      >
                        {perm}
                      </span>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
