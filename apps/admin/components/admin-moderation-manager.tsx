'use client';

import React, { useCallback, useEffect, useState } from 'react';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

interface ModerationReview {
  id: string;
  authorLabel?: string;
  listingSlug?: string;
  overallRating?: number;
  comment: string;
  partnerReply?: string | null;
  status: string;
  createdAt?: string;
}

interface ModerationReport {
  id: string;
  category: string;
  description: string;
  status: string;
  createdAt?: string;
}

interface InspectedEvidence {
  reportId: string;
  conversation: {
    id: string;
    buyerDisplayName: string;
    partnerDisplayName: string;
    status: string;
  };
  messages: Array<{
    id: string;
    senderName: string;
    senderRole: string;
    text: string;
    hasAttachment: boolean;
    createdAt: string;
  }>;
}

function extractChatIdFromReport(description: string): string | null {
  const m = description.match(/\[Chat\s+([a-f0-9-]{8,36})/i);
  return m?.[1] ?? null;
}

export function AdminModerationManager() {
  const [reports, setReports] = useState<ModerationReport[]>([]);
  const [reviews, setReviews] = useState<ModerationReview[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'resolved'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyBusyId, setReplyBusyId] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<InspectedEvidence | null>(null);
  const [inspectBusy, setInspectBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/moderation', { cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as {
        reports?: ModerationReport[];
        reviews?: ModerationReview[];
        message?: string;
      };
      if (!res.ok) {
        setError(data.message ?? `HTTP ${res.status} (check moderator permissions).`);
        return;
      }
      setReports(data.reports ?? []);
      setReviews(data.reviews ?? []);
    } catch {
      setError('Unable to reach /api/admin/moderation.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const sendAdminReply = async (reviewId: string) => {
    const reply = (replyDrafts[reviewId] ?? '').trim();
    if (reply.length < 3) return;
    setReplyBusyId(reviewId);
    try {
      const res = await fetch('/api/admin/moderation/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewId, reply })
      });
      if (res.ok) {
        setToast('Official reply published ✓');
        setReplyDrafts((prev) => ({ ...prev, [reviewId]: '' }));
        await load();
      } else {
        setToast('Could not publish reply.');
      }
    } finally {
      setReplyBusyId(null);
    }
  };

  const act = async (targetType: 'review' | 'report', targetId: string, decision: string) => {
    const res = await fetch('/api/admin/moderation/decide', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idem('mod-act')
      },
      body: JSON.stringify({
        targetType,
        targetId,
        decision,
        reason: `Moderator decision (${decision})`
      })
    });
    setToast(res.ok ? `Decision "${decision}" recorded ✓` : 'Action refused.');
    if (res.ok) await load();
  };

  const inspectReportedChat = async (reportId: string, chatId: string) => {
    setInspectBusy(true);
    try {
      const res = await fetch(`/api/admin/moderation/chat/${encodeURIComponent(chatId)}/inspect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportId,
          reason: `Break-glass moderation inspection for report ${reportId.slice(0, 8)}`
        })
      });
      const data = (await res.json().catch(() => ({}))) as {
        conversation?: InspectedEvidence['conversation'];
        messages?: InspectedEvidence['messages'];
        message?: string;
      };
      if (!res.ok || !data.conversation) {
        setToast(data.message ?? 'Unable to inspect conversation.');
        return;
      }
      setEvidence({
        reportId,
        conversation: data.conversation,
        messages: data.messages ?? []
      });
      setToast('Break-glass access logged to Audit Trail ✓');
    } finally {
      setInspectBusy(false);
    }
  };

  const toggleFreezeChat = async (chatId: string, freeze: boolean) => {
    const res = await fetch(`/api/admin/moderation/chat/${encodeURIComponent(chatId)}/freeze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        freeze,
        reason: freeze ? 'Thread frozen during abuse investigation.' : 'Thread reopened by moderator.'
      })
    });
    if (res.ok) {
      setToast(freeze ? 'Conversation frozen ✓' : 'Conversation reopened ✓');
      setEvidence((prev) =>
        prev && prev.conversation.id === chatId
          ? { ...prev, conversation: { ...prev.conversation, status: freeze ? 'blocked' : 'active' } }
          : prev
      );
    }
  };

  const filteredReviews = reviews.filter((r) => {
    if (statusFilter === 'pending') return r.status === 'pending_moderation';
    if (statusFilter === 'resolved') return r.status !== 'pending_moderation';
    return true;
  });

  const filteredReports = reports.filter((rep) => {
    if (statusFilter === 'pending') return rep.status === 'open' || rep.status === 'in_review';
    if (statusFilter === 'resolved') return rep.status !== 'open' && rep.status !== 'in_review';
    return true;
  });

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {(
            [
              { k: 'all', label: `All (${reviews.length + reports.length})` },
              { k: 'pending', label: 'Pending' },
              { k: 'resolved', label: 'Resolved' }
            ] as const
          ).map((tab) => (
            <button
              key={tab.k}
              type="button"
              onClick={() => setStatusFilter(tab.k)}
              className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                statusFilter === tab.k
                  ? 'bg-[#064E3B] text-white'
                  : 'border border-[#E2E7DC] bg-white text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="rounded-full border border-[#E2E7DC] bg-white px-3 py-1 text-[11px] font-bold text-[#064E3B] transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#34D399]"
        >
          {loading ? 'Loading…' : 'Refresh'}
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

      <div className="grid gap-4 md:grid-cols-2">
        {/* Buyer Reviews */}
        <div className="space-y-2.5 rounded-2xl border border-[#E2E7DC] bg-white p-4 dark:border-[#223D32] dark:bg-[#12271F]">
          <h2 className="text-sm font-extrabold text-[#0B1F17] dark:text-white">
            Buyer Reviews ({filteredReviews.length})
          </h2>
          {filteredReviews.length === 0 ? (
            <p className="text-[#5F6E66] dark:text-[#8FA49A]">No reviews in this view.</p>
          ) : (
            filteredReviews.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/60 p-3 dark:border-[#223D32] dark:bg-[#091812]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#0B1F17] dark:text-white">
                    {r.authorLabel ?? r.id.slice(0, 8)} {typeof r.overallRating === 'number' ? `· ★ ${r.overallRating}` : ''}
                  </span>
                  <span className="rounded-full bg-[#064E3B]/10 px-2 py-0.5 text-[10px] font-bold uppercase text-[#064E3B] dark:text-[#34D399]">
                    {r.status}
                  </span>
                </div>
                {r.listingSlug ? (
                  <p className="mt-0.5 font-mono text-[10px] text-[#5F6E66] dark:text-[#8FA49A]">
                    {r.listingSlug}
                  </p>
                ) : null}
                <p className="mt-1.5 text-[#0B1F17] dark:text-[#E6EEE9]">{r.comment}</p>
                {r.partnerReply ? (
                  <div className="mt-2 rounded-lg border-l-2 border-[#064E3B] bg-[#064E3B]/10 px-2.5 py-1.5 text-[11px] text-[#0B1F17] dark:text-[#D5E6DD]">
                    <span className="font-bold text-[#064E3B] dark:text-[#34D399]">Reply: </span>
                    {r.partnerReply}
                  </div>
                ) : null}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <input
                    type="text"
                    value={replyDrafts[r.id] ?? ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))
                    }
                    placeholder={r.partnerReply ? 'Edit official reply…' : 'Official reply…'}
                    className="min-w-0 flex-1 rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1 text-[11px] text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={replyBusyId === r.id || (replyDrafts[r.id] ?? '').trim().length < 3}
                    onClick={() => void sendAdminReply(r.id)}
                    className="rounded-lg bg-[#0B1F17] px-2.5 py-1 font-bold text-[#F59E0B] disabled:opacity-40"
                  >
                    {replyBusyId === r.id ? '…' : 'Reply'}
                  </button>
                </div>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void act('review', r.id, 'approve_review')}
                    className="rounded-lg bg-[#064E3B] px-2.5 py-1 font-bold text-white"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => void act('review', r.id, 'reject_review')}
                    className="rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1 font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Reports & Break-Glass Chat Evidence */}
        <div className="space-y-2.5 rounded-2xl border border-[#E2E7DC] bg-white p-4 dark:border-[#223D32] dark:bg-[#12271F]">
          <h2 className="text-sm font-extrabold text-[#0B1F17] dark:text-white">
            Reports ({filteredReports.length})
          </h2>
          {filteredReports.length === 0 ? (
            <p className="text-[#5F6E66] dark:text-[#8FA49A]">No reports in this view.</p>
          ) : (
            filteredReports.map((rep) => {
              const chatId = rep.category === 'chat_abuse' ? extractChatIdFromReport(rep.description) : null;
              return (
                <div
                  key={rep.id}
                  className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/60 p-3 dark:border-[#223D32] dark:bg-[#091812]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0B1F17] dark:text-white">{rep.category}</span>
                    <span className="rounded-full bg-[#F59E0B]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#92400E] dark:text-[#F59E0B]">
                      {rep.status}
                    </span>
                  </div>
                  <p className="mt-1 text-[#4B5B53] dark:text-[#C2D1C9]">{rep.description}</p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {chatId ? (
                      <button
                        type="button"
                        disabled={inspectBusy}
                        onClick={() => void inspectReportedChat(rep.id, chatId)}
                        className="rounded-lg bg-[#064E3B] px-2.5 py-1 font-bold text-white transition hover:bg-[#053F30]"
                      >
                        Inspect Evidence (Audited)
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void act('report', rep.id, 'suspend_listing')}
                      className="rounded-lg bg-[#0B1F17] px-2.5 py-1 font-semibold text-[#F59E0B]"
                    >
                      Suspend
                    </button>
                    <button
                      type="button"
                      onClick={() => void act('report', rep.id, 'dismiss_report')}
                      className="rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1 font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Break-Glass Audited Chat Evidence Modal */}
      {evidence ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F17]/65 p-4 backdrop-blur-sm">
          <div className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white shadow-2xl dark:border-[#223D32] dark:bg-[#0B1F17]">
            <div className="flex items-center justify-between border-b border-[#E2E7DC] px-4 py-3 dark:border-[#223D32]">
              <div>
                <p className="text-sm font-black text-[#0B1F17] dark:text-white">
                  Audited Chat Evidence
                </p>
                <p className="text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                  {evidence.conversation.buyerDisplayName} ↔ {evidence.conversation.partnerDisplayName} ·{' '}
                  <span className="uppercase">{evidence.conversation.status}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEvidence(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#F3F5EE] font-black text-[#0B1F17] dark:bg-[#12271F] dark:text-white"
              >
                ×
              </button>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-4">
              {evidence.messages.length === 0 ? (
                <p className="text-center text-[#5F6E66]">No messages in this thread.</p>
              ) : (
                evidence.messages.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-2.5 dark:border-[#223D32] dark:bg-[#12271F]"
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">
                      <span>
                        {m.senderName} ({m.senderRole})
                      </span>
                      <span>{m.createdAt.slice(0, 16).replace('T', ' ')}</span>
                    </div>
                    <p className="mt-1 text-xs text-[#0B1F17] dark:text-white">
                      {m.text || (m.hasAttachment ? '[Media attachment]' : '[Card]')}
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[#E2E7DC] bg-[#F3F5EE]/60 px-4 py-3 dark:border-[#223D32] dark:bg-[#091812]">
              <button
                type="button"
                onClick={() =>
                  void toggleFreezeChat(
                    evidence.conversation.id,
                    evidence.conversation.status === 'active'
                  )
                }
                className="rounded-xl bg-[#0B1F17] px-3.5 py-2 text-xs font-extrabold text-[#F59E0B]"
              >
                {evidence.conversation.status === 'active' ? 'Freeze Thread' : 'Reopen Thread'}
              </button>
              <button
                type="button"
                onClick={() => setEvidence(null)}
                className="rounded-xl border border-[#E2E7DC] bg-white px-3.5 py-2 text-xs font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
