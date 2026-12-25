'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';

interface InviteInfo {
  email: string;
  displayName: string;
  roleKey: string;
  inviteExpiresAt: string;
}

export default function AdminAcceptInvitePage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = String(params?.token ?? '');

  const [invite, setInvite] = useState<InviteInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) {
      setError('Invalid invitation link.');
      setLoading(false);
      return;
    }
    void (async () => {
      try {
        const res = await fetch(`/api/admin/team/invitations/accept?token=${encodeURIComponent(token)}`, {
          cache: 'no-store'
        });
        const data = (await res.json().catch(() => ({}))) as Partial<InviteInfo> & { message?: string };
        if (!res.ok || !data.email) {
          setError(data.message ?? 'This invitation link is invalid or expired.');
          return;
        }
        setInvite(data as InviteInfo);
        setDisplayName(data.displayName ?? '');
      } catch {
        setError('Unable to verify invitation link.');
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirmPw) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/team/invitations/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          password,
          displayName: displayName.trim() || undefined
        })
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        setError(data.message ?? 'Activation failed.');
        return;
      }
      setDone(true);
      setTimeout(() => router.push('/auth/sign-in'), 1800);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md rounded-3xl border border-[#DCE5DD] bg-white/95 p-6 shadow-2xl backdrop-blur-md dark:border-[#223D32] dark:bg-[#0D2119]/95 sm:p-8">
      <div className="mb-5">
        <span className="inline-flex rounded-full bg-[#064E3B]/10 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[#064E3B] dark:bg-[#10B981]/15 dark:text-[#34D399]">
          AfroLink Admin Team
        </span>
        <h1 className="mt-2.5 text-xl font-black text-[#0B1F17] dark:text-white">
          Accept Team Invitation
        </h1>
      </div>

      {loading ? (
        <p className="py-6 text-center text-xs font-semibold text-[#5F6E66]">Verifying invitation…</p>
      ) : done ? (
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#064E3B] p-4 text-xs font-bold text-white">
            Your Admin Team account is now active. Redirecting to sign-in…
          </div>
          <Link
            href="/auth/sign-in"
            className="block w-full rounded-xl bg-[#064E3B] py-2.5 text-center text-xs font-extrabold text-white"
          >
            Sign in to Admin Panel →
          </Link>
        </div>
      ) : !invite ? (
        <div className="space-y-4">
          <div className="rounded-2xl bg-red-50 p-4 text-xs font-bold text-red-700 dark:bg-red-950/40 dark:text-red-300">
            {error ?? 'Invalid invitation link.'}
          </div>
          <Link
            href="/auth/sign-in"
            className="block w-full rounded-xl border border-[#DCE5DD] py-2.5 text-center text-xs font-extrabold text-[#0B1F17] dark:border-[#223D32] dark:text-white"
          >
            Back to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {error ? (
            <div className="rounded-xl bg-red-50 px-3.5 py-2.5 font-bold text-red-700 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          ) : null}

          <div className="rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE]/70 p-3.5 dark:border-[#223D32] dark:bg-[#091812]">
            <p className="font-mono text-xs font-extrabold text-[#064E3B] dark:text-[#34D399]">
              {invite.email}
            </p>
            <p className="mt-1 text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">
              Assigned role: <span className="uppercase text-[#0B1F17] dark:text-white">{invite.roleKey}</span>
            </p>
          </div>

          <label className="block space-y-1">
            <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Full Name</span>
            <input
              type="text"
              required
              minLength={2}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-[#DCE5DD] bg-white px-3.5 py-2.5 font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
              Create Password <span className="text-red-500">*</span>
            </span>
            <input
              type="password"
              required
              minLength={10}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 10 chars, upper + lower + digit"
              className="w-full rounded-xl border border-[#DCE5DD] bg-white px-3.5 py-2.5 font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
              Confirm Password <span className="text-red-500">*</span>
            </span>
            <input
              type="password"
              required
              minLength={10}
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              className="w-full rounded-xl border border-[#DCE5DD] bg-white px-3.5 py-2.5 font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#064E3B] py-3 text-xs font-extrabold text-white transition hover:bg-[#053D2E] disabled:opacity-50"
          >
            {submitting ? 'Activating…' : 'Activate Admin Account'}
          </button>
        </form>
      )}
    </div>
  );
}
