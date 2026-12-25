'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

const WEB_URL = (process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3100').replace(/\/+$/, '');

const ERRORS: Record<string, string> = {
  INVALID_CREDENTIALS: 'E-mail ou mot de passe incorrect.',
  EMAIL_NOT_CONFIRMED: 'Confirmez d’abord votre adresse e-mail.',
  FORBIDDEN: 'Ce compte n’a pas accès à l’espace équipe.',
  ACCOUNT_BLOCKED: 'Ce compte est suspendu.',
  DEVICE_LIMIT_REACHED: 'Limite d’appareils connectés atteinte.',
  INVALID_MFA_CODE: 'Code incorrect.',
  MFA_NOT_ENROLLED: 'Configurez d’abord votre application d’authentification.',
  SESSION_EXPIRED: 'Session expirée. Reconnectez-vous.',
  RATE_LIMITED: 'Trop de tentatives. Patientez un instant.',
  VALIDATION_ERROR: 'Vérifiez les champs.',
  AUTH_NOT_CONFIGURED: 'Service indisponible.',
  AUTH_SERVICE_UNREACHABLE: 'Serveur d’authentification temporairement injoignable.',
  DIRECTORY_UNAVAILABLE: 'Impossible de vérifier vos droits équipe pour le moment.',
  NETWORK: 'Connexion impossible. Réessayez.'
};
const message = (code?: string) => (code && ERRORS[code]) || 'Une erreur est survenue.';

async function call<T = Record<string, unknown>>(path: string, method: 'GET' | 'POST', body?: unknown) {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET') headers['Idempotency-Key'] = `adm-${globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)}`;
  try {
    const res = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const data = (await res.json().catch(() => ({}))) as T & { code?: string };
    return { ok: res.ok, data };
  } catch {
    return { ok: false, data: { code: 'NETWORK' } as T & { code?: string } };
  }
}

const input =
  'block h-12 w-full rounded-xl border border-[#D3E2DA] bg-[#F7FAF8] px-3.5 text-[15px] text-[#0B1F17] placeholder:text-[#7A8F85] outline-none transition focus:border-[#064E3B] focus:bg-white focus:ring-4 focus:ring-[#064E3B]/15 dark:border-emerald-800/70 dark:bg-[#061711] dark:text-white dark:placeholder:text-[#6B8B7E] dark:focus:border-emerald-400 dark:focus:bg-[#071C15] dark:focus:ring-emerald-400/20';
const primary =
  'flex h-12 w-full items-center justify-center rounded-xl bg-[#064E3B] text-[15px] font-bold text-white shadow-[0_10px_24px_-10px_rgba(6,78,59,0.8)] transition hover:bg-[#047857] dark:bg-[#059669] dark:hover:bg-[#10B981] disabled:cursor-not-allowed disabled:opacity-60';

function ErrorText({ text }: { text: string | null }) {
  return text ? (
    <p role="alert" className="text-sm font-semibold text-[#B91C1C]">
      {text}
    </p>
  ) : null;
}

interface BlockedDeviceSession {
  sid: string;
  deviceLabel: string;
  ipHint: string | null;
  lastSeenAt: string;
}

export function AdminSignInForm({ demo = false }: { demo?: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [role, setRole] = useState('admin');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Device-limit modal state (2 devices for staff, 3 for admin)
  const [limitModal, setLimitModal] = useState<{
    maxDevices: number;
    isAdmin: boolean;
    message: string;
    activeSessions: BlockedDeviceSession[];
  } | null>(null);
  const [selectedSid, setSelectedSid] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [unlockNote, setUnlockNote] = useState('');
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [unlockFeedback, setUnlockFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    const body = demo ? { email: email || 'ops.admin@afrolink.test', staffRoles: [role] } : { email, password };
    const res = await call<{
      enrolled?: boolean;
      maxDevices?: number;
      isAdmin?: boolean;
      message?: string;
      activeSessions?: BlockedDeviceSession[];
    }>('/api/admin/auth/session', 'POST', body);
    setBusy(false);
    if (!res.ok) {
      if (res.data.code === 'DEVICE_LIMIT_REACHED') {
        const list = res.data.activeSessions ?? [];
        setLimitModal({
          maxDevices: res.data.maxDevices ?? 2,
          isAdmin: Boolean(res.data.isAdmin),
          message:
            res.data.message ??
            'Vous êtes déjà connecté sur 2 appareils. Veuillez vous déconnecter sur l’un des appareils pour pouvoir vous connecter à nouveau.',
          activeSessions: list
        });
        setSelectedSid(list[0]?.sid ?? '');
        setConfirmPw('');
        setUnlockNote('');
        setUnlockFeedback(null);
        return;
      }
      return setError(message(res.data.code));
    }
    router.push(res.data.enrolled === false ? '/auth/mfa?setup=1' : '/auth/mfa');
  };

  const handleDeviceUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSid || !confirmPw) return;
    setUnlockBusy(true);
    setUnlockFeedback(null);
    const res = await call<{ mode?: string; message?: string }>('/api/admin/auth/device-unlock', 'POST', {
      email: email.trim().toLowerCase(),
      password: confirmPw,
      targetSid: selectedSid,
      note: unlockNote.trim() || undefined
    });
    setUnlockBusy(false);
    if (!res.ok) {
      setUnlockFeedback({
        ok: false,
        text: res.data.message ?? 'Mot de passe incorrect ou appareil introuvable.'
      });
      return;
    }
    setUnlockFeedback({
      ok: true,
      text:
        res.data.message ??
        (res.data.mode === 'revoked_immediately'
          ? 'Appareil déconnecté ✓ Vous pouvez maintenant vous connecter.'
          : 'Demande envoyée à votre administrateur ✓')
    });
    if (res.data.mode === 'revoked_immediately') {
      setTimeout(() => {
        setLimitModal(null);
        void submit();
      }, 900);
    }
  };

  return (
    <>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="adm-email" className="mb-1.5 block text-[13px] font-semibold text-[#233B30] dark:text-emerald-100/90">
            E-mail
          </label>
          <input id="adm-email" type="email" autoComplete="username" className={input} value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        {demo ? (
          <div>
            <label htmlFor="adm-role" className="mb-1.5 block text-[13px] font-semibold text-[#233B30] dark:text-emerald-100/90">
              Rôle (démo)
            </label>
            <select id="adm-role" value={role} onChange={(e) => setRole(e.target.value)} className={input}>
              <option value="admin">Administrateur</option>
              <option value="editor">Éditeur</option>
              <option value="verifier">Vérificateur</option>
              <option value="moderator">Modérateur</option>
              <option value="sales">Commercial</option>
            </select>
          </div>
        ) : (
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="adm-password" className="text-[13px] font-semibold text-[#233B30] dark:text-emerald-100/90">
                Mot de passe
              </label>
              <a href={`${WEB_URL}/fr/auth/forgot`} className="text-[13px] font-semibold text-[#064E3B] hover:underline">
                Oublié ?
              </a>
            </div>
            <div className="relative">
              <input
                id="adm-password"
                type={show ? 'text' : 'password'}
                autoComplete="current-password"
                className={`${input} pr-20`}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                className="absolute inset-y-0 right-2 my-1.5 rounded-lg px-2 text-xs font-bold text-[#5F6E66] hover:text-[#064E3B]"
              >
                {show ? 'Masquer' : 'Afficher'}
              </button>
            </div>
          </div>
        )}
        <ErrorText text={error} />
        <button type="submit" disabled={busy || (!demo && (!email || !password))} className={primary}>
          {busy ? '…' : 'Continuer'}
        </button>
      </form>

      {/* Concurrent Device Limit Modal (2 devices for staff, 3 for admin) */}
      {limitModal ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F17]/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-[#DCE5DD] bg-white shadow-2xl dark:border-[#223D32] dark:bg-[#0D2119]">
            <div className="flex items-center justify-between bg-[#0B1F17] px-5 py-4 text-white">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#F59E0B]">
                  Sécurité · {limitModal.activeSessions.length}/{limitModal.maxDevices} appareils
                </p>
                <h2 className="mt-0.5 text-base font-black">Limite d’appareils atteinte</h2>
              </div>
              <button
                type="button"
                onClick={() => setLimitModal(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-xs font-black text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleDeviceUnlock} className="space-y-4 p-5 text-xs">
              <p className="font-semibold leading-relaxed text-[#233B30] dark:text-[#D5E6DD]">
                {limitModal.message}
              </p>

              {/* Active devices selector */}
              <div className="space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                  Appareils actuellement connectés
                </p>
                {limitModal.activeSessions.map((s) => (
                  <label
                    key={s.sid}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${
                      selectedSid === s.sid
                        ? 'border-[#064E3B] bg-[#ECFDF5] dark:border-[#34D399] dark:bg-[#064E3B]/25'
                        : 'border-[#DCE5DD] bg-[#F3F5EE]/50 dark:border-[#223D32] dark:bg-[#091812]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="lost-device"
                      checked={selectedSid === s.sid}
                      onChange={() => setSelectedSid(s.sid)}
                      className="accent-[#064E3B]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-extrabold text-[#0B1F17] dark:text-white">{s.deviceLabel}</p>
                      <p className="text-[10.5px] text-[#5F6E66] dark:text-[#8FA49A]">
                        {s.ipHint ?? 'Local'} · {s.lastSeenAt.slice(0, 16).replace('T', ' ')}
                      </p>
                    </div>
                  </label>
                ))}
              </div>

              {/* Password re-confirmation for lost device assistance / self-unlock */}
              <div className="space-y-2.5 border-t border-[#E2E7DC] pt-3 dark:border-[#223D32]">
                <p className="font-bold text-[#0B1F17] dark:text-white">
                  {limitModal.isAdmin
                    ? 'Confirmez votre mot de passe pour déconnecter l’appareil sélectionné :'
                    : 'Appareil perdu ? Confirmez votre mot de passe pour demander à l’administrateur de le déconnecter :'}
                </p>
                <input
                  type="password"
                  required
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  placeholder="Confirmez votre mot de passe"
                  className="h-10 w-full rounded-xl border border-[#DCE5DD] bg-[#F7FAF8] px-3 text-xs font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                />
                {!limitModal.isAdmin ? (
                  <input
                    type="text"
                    value={unlockNote}
                    onChange={(e) => setUnlockNote(e.target.value)}
                    placeholder="Motif (ex: téléphone perdu ou au bureau)"
                    className="h-10 w-full rounded-xl border border-[#DCE5DD] bg-[#F7FAF8] px-3 text-xs font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                  />
                ) : null}
              </div>

              {unlockFeedback ? (
                <div
                  className={`rounded-xl px-3.5 py-2.5 font-bold ${
                    unlockFeedback.ok
                      ? 'bg-[#064E3B] text-white'
                      : 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'
                  }`}
                >
                  {unlockFeedback.text}
                </div>
              ) : null}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setLimitModal(null)}
                  className="rounded-xl border border-[#DCE5DD] px-4 py-2 font-bold text-[#5F6E66] dark:border-[#223D32]"
                >
                  Fermer
                </button>
                <button
                  type="submit"
                  disabled={unlockBusy || !selectedSid || !confirmPw}
                  className="rounded-xl bg-[#064E3B] px-4 py-2 font-extrabold text-white transition hover:bg-[#053D2E] disabled:opacity-50"
                >
                  {unlockBusy
                    ? '…'
                    : limitModal.isAdmin
                      ? 'Déconnecter cet appareil'
                      : 'Demander à l’admin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}

function CodeBoxes({ value, onChange, onComplete }: { value: string; onChange: (v: string) => void; onComplete: (v: string) => void }) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  useEffect(() => refs.current[0]?.focus(), []);
  const put = (from: number, digits: string) => {
    const chars = value.split('');
    let i = from;
    for (const d of digits) {
      if (i > 5) break;
      chars[i] = d;
      i += 1;
    }
    const next = chars.join('').slice(0, 6);
    onChange(next);
    refs.current[Math.min(i, 5)]?.focus();
    if (next.length === 6 && /^\d{6}$/.test(next)) onComplete(next);
  };
  return (
    <div className="flex gap-2" role="group" aria-label="Code à 6 chiffres">
      {Array.from({ length: 6 }).map((_, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Chiffre ${i + 1}`}
          value={value[i] ?? ''}
          onChange={(e) => {
            const d = e.target.value.replace(/\D/g, '');
            if (d) put(i, d);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace') {
              e.preventDefault();
              const chars = value.split('');
              if (chars[i]) chars.splice(i, 1);
              else if (i > 0) {
                chars.splice(i - 1, 1);
                refs.current[i - 1]?.focus();
              }
              onChange(chars.join(''));
            }
          }}
          onPaste={(e) => {
            e.preventDefault();
            put(0, e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6));
          }}
          className={`h-12 w-full min-w-0 rounded-xl border bg-white text-center text-lg font-bold outline-none focus:border-[#064E3B] focus:ring-4 focus:ring-[#064E3B]/10 ${
            value[i] ? 'border-[#064E3B]' : 'border-[#E2E7DC]'
          }`}
        />
      ))}
    </div>
  );
}

export function AdminMfaForm({ setup = false }: { setup?: boolean }) {
  const router = useRouter();
  const [enrollment, setEnrollment] = useState<{ factorId: string; qrCode: string | null; secret: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void (async () => {
      let needsSetup = setup;
      if (!needsSetup) {
        const status = await call<{ enrolled?: boolean }>('/api/admin/auth/mfa', 'GET');
        if (!status.ok) {
          setError(message(status.data.code));
          setLoading(false);
          return;
        }
        needsSetup = status.data.enrolled === false;
      }
      if (needsSetup) {
        const res = await call<{ factorId: string; qrCode: string | null; secret: string }>('/api/admin/auth/mfa/enroll', 'POST', {});
        if (res.ok) setEnrollment(res.data);
        else setError(message(res.data.code));
      }
      setLoading(false);
    })();
  }, [setup]);

  const verify = async (value = code) => {
    if (value.length !== 6) return;
    setBusy(true);
    setError(null);
    const res = await call('/api/admin/auth/mfa', 'POST', {
      code: value,
      method: 'totp',
      ...(enrollment ? { factorId: enrollment.factorId } : {})
    });
    setBusy(false);
    if (!res.ok) {
      setCode('');
      if (res.data.code === 'SESSION_EXPIRED') router.replace('/auth/sign-in');
      return setError(message(res.data.code));
    }
    router.replace('/dashboard');
    router.refresh();
  };

  if (loading) {
    return <div className="h-40 animate-pulse rounded-2xl bg-[#F3F5EE]" aria-busy="true" />;
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        void verify();
      }}
    >
      {enrollment ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/50 p-4">
          {enrollment.qrCode ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={enrollment.qrCode} alt="QR code" className="afl-keep-light h-44 w-44 rounded-xl bg-white p-2" />
          ) : null}
          <code className="max-w-full truncate rounded-lg bg-white px-2.5 py-1 font-mono text-xs text-[#0B1F17]">{enrollment.secret}</code>
        </div>
      ) : null}
      <CodeBoxes value={code} onChange={setCode} onComplete={(v) => void verify(v)} />
      <ErrorText text={error} />
      <button type="submit" disabled={busy || code.length !== 6} className={primary}>
        {busy ? '…' : 'Vérifier'}
      </button>
    </form>
  );
}
