'use client';

import React, { useCallback, useEffect, useState } from 'react';

interface ConciergeThread {
  id: string;
  buyerDisplayName: string;
  partnerDisplayName: string;
  listingSlug: string | null;
  status: string;
  unreadCount: number;
  lastMessageAt: string;
  messages: Array<{
    id: string;
    senderName: string;
    senderRole: 'buyer' | 'partner';
    messageType: string;
    text: string;
    createdAt: string;
  }>;
}

export function AdminConciergeManager() {
  const [threads, setThreads] = useState<ConciergeThread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/concierge', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { items?: ConciergeThread[] };
      const list = data.items ?? [];
      setThreads(list);
      setActiveId((prev) => prev ?? (list[0]?.id ?? null));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const active = threads.find((t) => t.id === activeId) ?? null;

  const sendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !draft.trim()) return;
    setSending(true);
    try {
      const res = await fetch('/api/admin/concierge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId: active.id, text: draft.trim() })
      });
      if (res.ok) {
        setDraft('');
        await load();
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid min-h-[520px] gap-4 text-xs lg:grid-cols-[300px_1fr]">
      {/* Left Thread List */}
      <div className="flex flex-col overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white dark:border-[#223D32] dark:bg-[#12271F]">
        <div className="flex items-center justify-between border-b border-[#F3F5EE] px-4 py-3 dark:border-[#223D32]">
          <span className="font-black text-[#0B1F17] dark:text-white">
            Concierge Threads ({threads.length})
          </span>
          <button
            type="button"
            onClick={() => void load()}
            className="text-[11px] font-bold text-[#064E3B] hover:underline dark:text-[#34D399]"
          >
            {loading ? '…' : 'Refresh'}
          </button>
        </div>
        <div className="flex-1 divide-y divide-[#F3F5EE] overflow-y-auto dark:divide-[#223D32]">
          {threads.length === 0 ? (
            <p className="p-6 text-center text-[#5F6E66] dark:text-[#8FA49A]">
              No unclaimed or market concierge inquiries yet.
            </p>
          ) : (
            threads.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveId(t.id)}
                className={`block w-full px-4 py-3 text-left transition ${
                  t.id === activeId
                    ? 'bg-[#064E3B] text-white'
                    : 'hover:bg-[#F3F5EE]/70 dark:hover:bg-[#091812]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-extrabold">{t.buyerDisplayName}</span>
                  {t.unreadCount > 0 ? (
                    <span className="rounded-full bg-[#F59E0B] px-1.5 py-0.5 text-[10px] font-black text-[#0B1F17]">
                      {t.unreadCount}
                    </span>
                  ) : null}
                </div>
                <p className={`mt-0.5 truncate text-[11px] ${t.id === activeId ? 'text-white/80' : 'text-[#5F6E66] dark:text-[#8FA49A]'}`}>
                  {t.partnerDisplayName}
                </p>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Right Active Thread */}
      <div className="flex flex-col overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white dark:border-[#223D32] dark:bg-[#12271F]">
        {!active ? (
          <div className="flex flex-1 items-center justify-center p-8 text-[#5F6E66] dark:text-[#8FA49A]">
            Select a Concierge conversation to respond.
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between border-b border-[#E2E7DC] px-4 py-3 dark:border-[#223D32]">
              <div>
                <p className="text-sm font-black text-[#0B1F17] dark:text-white">
                  {active.buyerDisplayName}
                </p>
                <p className="text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                  {active.partnerDisplayName}
                </p>
              </div>
              <span className="rounded-full bg-[#F59E0B]/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#92400E] dark:text-[#F59E0B]">
                Concierge Desk
              </span>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto bg-[#F3F5EE]/40 p-4 dark:bg-[#091812]">
              {active.messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.senderRole === 'partner' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[78%] rounded-2xl px-3.5 py-2 ${
                      m.messageType === 'system'
                        ? 'bg-white text-[10.5px] text-[#5F6E66] dark:bg-[#12271F] dark:text-[#8FA49A]'
                        : m.senderRole === 'partner'
                          ? 'bg-[#064E3B] text-white'
                          : 'border border-[#E2E7DC] bg-white text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white'
                    }`}
                  >
                    <p className="whitespace-pre-wrap text-xs">{m.text || '[Listing card]'}</p>
                    <p className="mt-1 text-right text-[9.5px] opacity-70">
                      {m.createdAt.slice(11, 16)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={sendReply}
              className="flex items-center gap-2 border-t border-[#E2E7DC] p-3 dark:border-[#223D32]"
            >
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Reply as AfroLink Concierge…"
                className="flex-1 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3.5 py-2 text-xs text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                className="rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-50"
              >
                {sending ? '…' : 'Send'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
