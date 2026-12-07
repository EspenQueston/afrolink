'use client';

import React, { useCallback, useEffect, useState } from 'react';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

interface VerificationCaseItem {
  id: string;
  organizationId: string;
  targetTrustLevel: string;
  status: string;
  documents: Array<{ id: string; documentType: string; mimeType: string }>;
}

export function AdminVerificationsManager() {
  const [cases, setCases] = useState<VerificationCaseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [signedInfo, setSignedInfo] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/verifications', { cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as { cases?: VerificationCaseItem[]; message?: string };
      if (!res.ok) {
        setError(data.message ?? `Erreur HTTP ${res.status} (vérifiez vos permissions KYB).`);
        return;
      }
      setCases(data.cases ?? []);
    } catch {
      setError('Impossible de joindre /api/admin/verifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const issueSignedUrl = async (docId: string) => {
    const res = await fetch(`/api/admin/verifications/documents/${docId}/signed-url`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idem('kyb-url') }
    });
    const data = (await res.json()) as { signedUrl?: string; expiresInSeconds?: number; message?: string };
    if (res.ok && data.signedUrl) {
      setSignedInfo(`URL éphémère (${data.expiresInSeconds}s) : ${data.signedUrl}`);
    } else {
      setToast(data.message ?? 'Accès document refusé.');
    }
  };

  const decide = async (
    vCase: VerificationCaseItem,
    decisionOutcome: 'approved' | 'more_info_required' | 'rejected'
  ) => {
    const docId = vCase.documents[0]?.id ?? '55555555-5555-4555-8555-555555555501';
    const res = await fetch(`/api/admin/verifications/${vCase.id}/decide`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idem('kyb-dec')
      },
      body: JSON.stringify({
        caseId: vCase.id,
        grantedTrustLevel: decisionOutcome === 'approved' ? 'identity_checked' : 'claimed',
        verificationMethod: 'business_license_registry_check',
        decisionOutcome,
        internalNotes: `Décision vérificateur Back-Office : ${decisionOutcome}.`,
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
        consultedDocumentIds: [docId]
      })
    });
    const data = (await res.json()) as { message?: string };
    setToast(res.ok ? `Dossier KYB mis à jour (${decisionOutcome}) ✓` : data.message ?? 'Erreur.');
    if (res.ok) await load();
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex items-center justify-between gap-2">
        <p className="font-bold text-[#5F6E66] dark:text-[#8FA49A]">
          {cases.length} dossier(s) KYB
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
        <div className="rounded-xl bg-[#0B1F17] px-4 py-2 font-semibold text-[#34D399]">
          {toast}
        </div>
      ) : null}
      {signedInfo ? (
        <div className="break-all rounded-xl border border-amber-300 bg-amber-50 p-3 font-mono text-[11px] text-amber-950">
          {signedInfo}
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {cases.map((c) => (
          <div key={c.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="font-mono font-bold text-slate-800">{c.id.slice(0, 8)}</span>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-900">
                {c.status}
              </span>
            </div>
            <p className="mt-1 text-slate-600">Cible : {c.targetTrustLevel}</p>

            <div className="mt-2.5 space-y-1.5">
              {c.documents.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => void issueSignedUrl(doc.id)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-left font-semibold text-slate-800 hover:bg-slate-100"
                >
                  Voir pièce ({doc.documentType}) · URL ≤ 120s
                </button>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#F3F5EE] pt-3">
              <button
                type="button"
                onClick={() => void decide(c, 'approved')}
                className="rounded-lg bg-[#064E3B] px-3 py-1 font-semibold text-white"
              >
                Approuver
              </button>
              <button
                type="button"
                onClick={() => void decide(c, 'more_info_required')}
                className="rounded-lg border border-[#F59E0B] bg-[#FEF3C7] px-3 py-1 font-semibold text-[#92400E]"
              >
                Complément
              </button>
              <button
                type="button"
                onClick={() => void decide(c, 'rejected')}
                className="rounded-lg border border-[#E2E7DC] bg-[#F3F5EE] px-3 py-1 font-semibold text-[#0B1F17]"
              >
                Rejeter
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
