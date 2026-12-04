'use client';

import React, { useState } from 'react';
import { CSV_SAMPLE_TEMPLATE, type CsvPreviewRow } from '@/lib/csv-listings';

interface PreviewResult {
  totalRows: number;
  validCount: number;
  errorCount: number;
  rows: Omit<CsvPreviewRow, 'payload'>[];
}

interface CommitResult {
  importedCount: number;
  failedCount: number;
  imported: Array<{ rowNumber: number; slug: string; id: string }>;
  failed: Array<{ rowNumber: number; slug: string; error: string }>;
}

function idem(prefix: string): string {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)}`;
}

export function AdminCsvPanel() {
  const [open, setOpen] = useState(false);
  const [csv, setCsv] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [commitResult, setCommitResult] = useState<CommitResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const downloadTemplate = () => {
    const blob = new Blob([`\uFEFF${CSV_SAMPLE_TEMPLATE}\n`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'afrolink-catalog-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const onFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsv(text);
    setPreview(null);
    setCommitResult(null);
    setError(null);
  };

  const runPreview = async () => {
    if (!csv.trim()) return;
    setBusy(true);
    setError(null);
    setCommitResult(null);
    try {
      const res = await fetch('/api/admin/listings/csv', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('csv-preview')
        },
        body: JSON.stringify({ csv, mode: 'preview' })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.message ?? 'Validation impossible.');
      } else {
        setPreview(data as PreviewResult);
      }
    } catch {
      setError('Erreur réseau lors de la prévisualisation.');
    } finally {
      setBusy(false);
    }
  };

  const runCommit = async () => {
    if (!csv.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/listings/csv', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('csv-commit')
        },
        body: JSON.stringify({ csv, mode: 'commit' })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.message ?? 'Import impossible.');
      } else {
        setCommitResult(data as CommitResult);
      }
    } catch {
      setError('Erreur réseau lors de l’import.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-[#E2E7DC] bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-extrabold text-[#0B1F17] sm:text-base">
            Import / Export CSV Catalogue
          </h2>
          <p className="text-xs text-[#5F6E66]">
            Validation Zod ligne par ligne avec prévisualisation avant import massif.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/admin/listings/csv"
            className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] px-3 py-2 text-xs font-bold text-[#0B1F17] transition hover:border-[#064E3B]"
          >
            Exporter CSV
          </a>
          <button
            type="button"
            onClick={downloadTemplate}
            className="rounded-xl border border-[#E2E7DC] px-3 py-2 text-xs font-semibold text-[#5F6E66] transition hover:border-[#064E3B] hover:text-[#0B1F17]"
          >
            Modèle CSV
          </button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="rounded-xl bg-[#064E3B] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#053F30]"
          >
            {open ? 'Fermer import' : 'Importer CSV'}
          </button>
        </div>
      </div>

      {open ? (
        <div className="mt-4 space-y-4 border-t border-[#E2E7DC] pt-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => void onFileChange(e)}
              className="text-xs"
            />
            <button
              type="button"
              onClick={() => {
                setCsv(CSV_SAMPLE_TEMPLATE);
                setPreview(null);
                setCommitResult(null);
              }}
              className="text-xs font-bold text-[#064E3B] hover:underline"
            >
              Charger l’exemple pilote
            </button>
          </div>

          <textarea
            rows={5}
            value={csv}
            onChange={(e) => {
              setCsv(e.target.value);
              setPreview(null);
            }}
            placeholder="Collez votre CSV ici ou importez un fichier .csv..."
            className="w-full rounded-xl border border-[#E2E7DC] p-3 font-mono text-xs"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy || !csv.trim()}
              onClick={() => void runPreview()}
              className="rounded-xl border border-[#064E3B] bg-white px-4 py-2 text-xs font-bold text-[#064E3B] transition hover:bg-[#ECFDF5] disabled:opacity-50"
            >
              {busy ? 'Analyse…' : '1. Prévisualiser & valider'}
            </button>
            {preview && preview.validCount > 0 ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void runCommit()}
                className="rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#053F30] disabled:opacity-50"
              >
                {busy ? 'Import…' : `2. Importer ${preview.validCount} fiche(s) valide(s)`}
              </button>
            ) : null}
          </div>

          {error ? (
            <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {error}
            </p>
          ) : null}

          {preview ? (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-3 text-xs font-bold">
                <span>Total : {preview.totalRows}</span>
                <span className="text-emerald-700">Valides : {preview.validCount}</span>
                <span className="text-red-700">Erreurs : {preview.errorCount}</span>
              </div>
              <div className="overflow-x-auto rounded-xl border border-[#E2E7DC]">
                <table className="min-w-full divide-y divide-[#E2E7DC] text-left text-xs">
                  <thead className="bg-[#F3F5EE]">
                    <tr>
                      <th className="px-3 py-2">Ligne</th>
                      <th className="px-3 py-2">Slug</th>
                      <th className="px-3 py-2">Nom</th>
                      <th className="px-3 py-2">Ville</th>
                      <th className="px-3 py-2">Statut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E7DC]">
                    {preview.rows.map((r) => (
                      <tr key={`${r.rowNumber}-${r.slug}`}>
                        <td className="px-3 py-2 font-mono">{r.rowNumber}</td>
                        <td className="px-3 py-2 font-mono">{r.slug || '—'}</td>
                        <td className="px-3 py-2">{r.officialName || '—'}</td>
                        <td className="px-3 py-2">{r.cityCode || '—'}</td>
                        <td className="px-3 py-2">
                          {r.valid ? (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700">
                              Valide
                            </span>
                          ) : (
                            <span className="text-red-700">{r.errors.join(' · ')}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {commitResult ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs">
              <p className="font-bold text-emerald-800">
                Import terminé : {commitResult.importedCount} créée(s), {commitResult.failedCount} ignorée(s).
              </p>
              {commitResult.failed.length > 0 ? (
                <ul className="mt-1 list-disc pl-5 text-red-700">
                  {commitResult.failed.map((f) => (
                    <li key={`${f.rowNumber}-${f.slug}`}>
                      Ligne {f.rowNumber} ({f.slug}) : {f.error}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
