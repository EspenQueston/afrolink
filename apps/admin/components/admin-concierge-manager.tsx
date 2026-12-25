'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

interface ChatLinkPreview {
  kind: 'place' | 'guide';
  slug: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  badge: string;
  href: string;
}

interface MessagingMessage {
  id: string;
  senderName: string;
  senderRole: 'buyer' | 'partner';
  messageType: 'text' | 'media' | 'link_card' | 'system';
  text: string;
  linkPreview: ChatLinkPreview | null;
  attachment: {
    url: string;
    mime: string;
    kind: 'image' | 'video';
  } | null;
  deliveredAt?: string;
  readAt?: string | null;
  recalledAt?: string | null;
  createdAt: string;
}

interface MessagingThread {
  id: string;
  buyerDisplayName: string;
  partnerDisplayName: string;
  listingSlug: string | null;
  listingContext: ChatLinkPreview | null;
  status: string;
  unreadCount: number;
  lastMessageAt: string;
  messages: MessagingMessage[];
}

interface MessagingFaq {
  id: string;
  shortcut: string;
  title: string;
  body: string;
  category: string;
  updatedAt: string;
}

const FAQ_CATEGORIES = ['General', 'Freight', 'Partners', 'Markets', 'Payments'] as const;

function resolveExternalUrl(webUrl: string, pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const base = webUrl.replace(/\/+$/, '');
  const rel = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${base}${rel}`;
}

export function AdminConciergeManager({ webUrl }: { webUrl: string }) {
  const [threads, setThreads] = useState<MessagingThread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  // WhatsApp Business-style FAQ / Quick Replies state
  const [faqs, setFaqs] = useState<MessagingFaq[]>([]);
  const [faqPanelOpen, setFaqPanelOpen] = useState(false);
  const [slashPickerOpen, setSlashPickerOpen] = useState(false);
  const [editingFaqId, setEditingFaqId] = useState<string | null>(null);
  const [faqShortcut, setFaqShortcut] = useState('');
  const [faqTitle, setFaqTitle] = useState('');
  const [faqCategory, setFaqCategory] = useState<string>('General');
  const [faqBody, setFaqBody] = useState('');
  const [savingFaq, setSavingFaq] = useState(false);
  const [faqError, setFaqError] = useState<string | null>(null);

  const timelineRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const loadThreads = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/concierge', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { items?: MessagingThread[] };
      const list = data.items ?? [];
      setThreads(list);
      setActiveId((prev) => prev ?? (list[0]?.id ?? null));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadFaqs = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/concierge/faqs', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { items?: MessagingFaq[] };
      setFaqs(data.items ?? []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadThreads();
    void loadFaqs();
  }, [loadThreads, loadFaqs]);

  const active = useMemo(
    () => threads.find((t) => t.id === activeId) ?? null,
    [threads, activeId]
  );

  // Scroll to bottom when thread or message count changes
  useEffect(() => {
    const el = timelineRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [activeId, active?.messages.length]);

  // WeChat-style auto-growing composer up to 144px (~6 lines), then vertical scroll
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const maxHeight = 144;
    const nextHeight = Math.min(Math.max(el.scrollHeight, 40), maxHeight);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }, [draft, activeId, faqPanelOpen]);

  const selectThread = async (thread: MessagingThread) => {
    setActiveId(thread.id);
    if (thread.unreadCount > 0) {
      setThreads((prev) =>
        prev.map((t) => (t.id === thread.id ? { ...t, unreadCount: 0 } : t))
      );
      try {
        await fetch('/api/admin/concierge', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ conversationId: thread.id })
        });
      } catch {
        // non-blocking
      }
    }
  };

  const sendText = async (rawText: string) => {
    const text = rawText.trim();
    if (!active || !text || sending) return;
    setSending(true);
    try {
      const res = await fetch('/api/admin/concierge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId: active.id, text })
      });
      if (res.ok) {
        setDraft('');
        setSlashPickerOpen(false);
        await loadThreads();
      }
    } finally {
      setSending(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendText(draft);
  };

  // Slash-command filter (WhatsApp Business style: typing "/" filters shortcuts live)
  const slashQuery = draft.startsWith('/') ? draft.slice(1).trim().toLowerCase() : '';
  const showSlashPopover = slashPickerOpen || draft.startsWith('/');
  const filteredFaqs = useMemo(() => {
    if (!slashQuery) return faqs;
    return faqs.filter(
      (f) =>
        f.shortcut.toLowerCase().includes(slashQuery) ||
        f.title.toLowerCase().includes(slashQuery) ||
        f.body.toLowerCase().includes(slashQuery)
    );
  }, [faqs, slashQuery]);

  const insertFaqIntoDraft = (faq: MessagingFaq) => {
    setDraft(faq.body);
    setSlashPickerOpen(false);
    inputRef.current?.focus();
  };

  const startEditFaq = (faq: MessagingFaq) => {
    setEditingFaqId(faq.id);
    setFaqShortcut(faq.shortcut);
    setFaqTitle(faq.title);
    setFaqCategory(faq.category || 'General');
    setFaqBody(faq.body);
    setFaqError(null);
  };

  const resetFaqForm = () => {
    setEditingFaqId(null);
    setFaqShortcut('');
    setFaqTitle('');
    setFaqCategory('General');
    setFaqBody('');
    setFaqError(null);
  };

  const saveFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    setFaqError(null);
    if (!faqShortcut.trim() || !faqTitle.trim() || !faqBody.trim()) {
      setFaqError('Shortcut, title, and reply text are required.');
      return;
    }
    setSavingFaq(true);
    try {
      const res = await fetch('/api/admin/concierge/faqs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingFaqId ?? undefined,
          shortcut: faqShortcut.trim(),
          title: faqTitle.trim(),
          category: faqCategory,
          body: faqBody.trim()
        })
      });
      const data = (await res.json()) as { items?: MessagingFaq[]; message?: string };
      if (!res.ok) {
        setFaqError(data.message ?? 'Could not save quick reply.');
        return;
      }
      if (data.items) setFaqs(data.items);
      resetFaqForm();
    } finally {
      setSavingFaq(false);
    }
  };

  const removeFaq = async (id: string) => {
    const res = await fetch(`/api/admin/concierge/faqs?id=${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
    if (res.ok) {
      const data = (await res.json()) as { items?: MessagingFaq[] };
      if (data.items) setFaqs(data.items);
      if (editingFaqId === id) resetFaqForm();
    }
  };

  return (
    <div className="space-y-4">
      {/* Top View Switcher: Inbox vs FAQ Quick Replies */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/80 p-1 dark:border-[#223D32] dark:bg-[#091812]">
          <button
            type="button"
            onClick={() => setFaqPanelOpen(false)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition ${
              !faqPanelOpen
                ? 'bg-[#064E3B] text-white shadow-sm'
                : 'text-[#4B5B53] hover:text-[#0B1F17] dark:text-[#9BB0A5] dark:hover:text-white'
            }`}
          >
            Inbox ({threads.length})
          </button>
          <button
            type="button"
            onClick={() => setFaqPanelOpen(true)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition ${
              faqPanelOpen
                ? 'bg-[#064E3B] text-white shadow-sm'
                : 'text-[#4B5B53] hover:text-[#0B1F17] dark:text-[#9BB0A5] dark:hover:text-white'
            }`}
          >
            FAQ Quick Replies ({faqs.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            void loadThreads();
            void loadFaqs();
          }}
          className="rounded-xl border border-[#E2E7DC] bg-white px-3 py-1.5 text-xs font-bold text-[#064E3B] transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#34D399]"
        >
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {/* FAQ / Quick Replies Builder (WhatsApp Business Style) */}
      {faqPanelOpen ? (
        <div className="grid gap-4 text-xs lg:grid-cols-[360px_1fr]">
          {/* Left Form: Create / Edit FAQ */}
          <form
            onSubmit={saveFaq}
            className="space-y-3 rounded-2xl border border-[#E2E7DC] bg-white p-4 dark:border-[#223D32] dark:bg-[#12271F]"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-[#0B1F17] dark:text-white">
                {editingFaqId ? 'Edit Quick Reply' : 'New FAQ Quick Reply'}
              </h2>
              {editingFaqId ? (
                <button
                  type="button"
                  onClick={resetFaqForm}
                  className="text-[11px] font-bold text-[#5F6E66] hover:text-[#0B1F17] dark:text-[#8FA49A]"
                >
                  Cancel
                </button>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#4B5B53] dark:text-[#9BB0A5]">
                  Shortcut
                </label>
                <div className="flex items-center rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-2.5 dark:border-[#223D32] dark:bg-[#091812]">
                  <span className="font-black text-[#064E3B] dark:text-[#F59E0B]">/</span>
                  <input
                    value={faqShortcut}
                    onChange={(e) => setFaqShortcut(e.target.value)}
                    placeholder="tarifs"
                    className="w-full bg-transparent px-1 py-2 text-xs font-bold text-[#0B1F17] focus:outline-none dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#4B5B53] dark:text-[#9BB0A5]">
                  Category
                </label>
                <select
                  value={faqCategory}
                  onChange={(e) => setFaqCategory(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-2.5 py-2 text-xs font-bold text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                >
                  {FAQ_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#4B5B53] dark:text-[#9BB0A5]">
                Title
              </label>
              <input
                value={faqTitle}
                onChange={(e) => setFaqTitle(e.target.value)}
                placeholder="e.g. Freight & Cargo Rates"
                className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 py-2 text-xs text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#4B5B53] dark:text-[#9BB0A5]">
                Message template
              </label>
              <textarea
                rows={5}
                value={faqBody}
                onChange={(e) => setFaqBody(e.target.value)}
                placeholder="Write the exact answer sent when typing /shortcut…"
                className="w-full resize-none rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 py-2 text-xs leading-relaxed text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
            </div>

            {faqError ? (
              <p className="text-[11px] font-bold text-red-600 dark:text-red-400">{faqError}</p>
            ) : null}

            <button
              type="submit"
              disabled={savingFaq}
              className="w-full rounded-xl bg-[#064E3B] py-2.5 text-xs font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-50"
            >
              {savingFaq ? 'Saving…' : editingFaqId ? 'Update Quick Reply' : 'Save Quick Reply'}
            </button>
          </form>

          {/* Right List: Saved Shortcuts */}
          <div className="overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white dark:border-[#223D32] dark:bg-[#12271F]">
            <div className="flex items-center justify-between border-b border-[#F3F5EE] px-4 py-3 dark:border-[#223D32]">
              <span className="font-black text-[#0B1F17] dark:text-white">
                Saved Shortcuts ({faqs.length})
              </span>
              <span className="text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                Type <code className="rounded bg-[#F3F5EE] px-1.5 py-0.5 font-black text-[#064E3B] dark:bg-[#091812] dark:text-[#F59E0B]">/</code> in chat to trigger
              </span>
            </div>
            <div className="divide-y divide-[#F3F5EE] dark:divide-[#223D32]">
              {faqs.length === 0 ? (
                <p className="p-8 text-center text-[#5F6E66] dark:text-[#8FA49A]">
                  No FAQ shortcuts yet. Create one on the left.
                </p>
              ) : (
                faqs.map((faq) => (
                  <div
                    key={faq.id}
                    className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-[#064E3B] px-2 py-0.5 font-mono text-[11px] font-black text-[#F59E0B]">
                          /{faq.shortcut}
                        </span>
                        <span className="font-extrabold text-[#0B1F17] dark:text-white">
                          {faq.title}
                        </span>
                        <span className="rounded-full bg-[#F3F5EE] px-2 py-0.5 text-[10px] font-bold text-[#5F6E66] dark:bg-[#091812] dark:text-[#8FA49A]">
                          {faq.category}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap text-[11.5px] leading-relaxed text-[#4B5B53] dark:text-[#B9CBC2]">
                        {faq.body}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {active ? (
                        <button
                          type="button"
                          onClick={() => {
                            setFaqPanelOpen(false);
                            insertFaqIntoDraft(faq);
                          }}
                          className="rounded-lg bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-extrabold text-[#0B1F17] transition hover:bg-[#F59E0B]/30 dark:bg-[#F59E0B]/20 dark:text-[#FEF3C7]"
                        >
                          Use
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => startEditFaq(faq)}
                        className="rounded-lg border border-[#E2E7DC] px-2.5 py-1 text-[11px] font-bold text-[#0B1F17] hover:border-[#064E3B] dark:border-[#223D32] dark:text-white"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeFaq(faq.id)}
                        className="rounded-lg border border-[#E2E7DC] px-2.5 py-1 text-[11px] font-bold text-red-600 hover:border-red-500 dark:border-[#223D32] dark:text-red-400"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Main Messaging Split Pane */
        <div className="grid h-[620px] gap-4 text-xs lg:grid-cols-[300px_1fr]">
          {/* Left Thread List */}
          <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white dark:border-[#223D32] dark:bg-[#12271F]">
            <div className="flex items-center justify-between border-b border-[#F3F5EE] px-4 py-3 dark:border-[#223D32]">
              <span className="font-black text-[#0B1F17] dark:text-white">
                Conversations ({threads.length})
              </span>
            </div>
            <div className="flex-1 divide-y divide-[#F3F5EE] overflow-y-auto dark:divide-[#223D32]">
              {threads.length === 0 ? (
                <p className="p-6 text-center text-[#5F6E66] dark:text-[#8FA49A]">
                  No conversations yet.
                </p>
              ) : (
                threads.map((t) => {
                  const lastMsg = t.messages[t.messages.length - 1];
                  const snippet = lastMsg
                    ? lastMsg.text || (lastMsg.linkPreview ? lastMsg.linkPreview.title : 'Media')
                    : t.partnerDisplayName;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => void selectThread(t)}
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
                      <p
                        className={`mt-0.5 truncate text-[11px] font-semibold ${
                          t.id === activeId
                            ? 'text-[#F59E0B]'
                            : 'text-[#064E3B] dark:text-[#34D399]'
                        }`}
                      >
                        {t.partnerDisplayName}
                      </p>
                      <p
                        className={`mt-0.5 truncate text-[10.5px] ${
                          t.id === activeId
                            ? 'text-white/75'
                            : 'text-[#5F6E66] dark:text-[#8FA49A]'
                        }`}
                      >
                        {snippet}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Active Thread */}
          <div className="relative flex min-h-0 flex-col overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white dark:border-[#223D32] dark:bg-[#12271F]">
            {!active ? (
              <div className="flex flex-1 items-center justify-center p-8 text-[#5F6E66] dark:text-[#8FA49A]">
                Select a conversation to reply.
              </div>
            ) : (
              <>
                {/* Thread Header */}
                <div className="flex items-center justify-between gap-3 border-b border-[#E2E7DC] px-4 py-3 dark:border-[#223D32]">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-[#0B1F17] dark:text-white">
                      {active.buyerDisplayName}
                    </p>
                    <p className="truncate text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                      {active.partnerDisplayName}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {active.listingContext ? (
                      <a
                        href={resolveExternalUrl(webUrl, active.listingContext.href)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-full border border-[#E2E7DC] px-3 py-1 text-[11px] font-extrabold text-[#064E3B] transition hover:border-[#064E3B] dark:border-[#223D32] dark:text-[#34D399]"
                      >
                        Open listing ↗
                      </a>
                    ) : null}
                    <span className="rounded-full bg-[#064E3B]/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#064E3B] dark:bg-[#F59E0B]/15 dark:text-[#F59E0B]">
                      AfroLink Desk
                    </span>
                  </div>
                </div>

                {/* Pinned Listing Banner (Taobao-style context) */}
                {active.listingContext ? (
                  <a
                    href={resolveExternalUrl(webUrl, active.listingContext.href)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 border-b border-[#E2E7DC] bg-[#F3F5EE]/75 px-4 py-2 transition hover:bg-[#F3F5EE] dark:border-[#223D32] dark:bg-[#091812]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={active.listingContext.imageUrl}
                      alt={active.listingContext.title}
                      className="h-9 w-9 shrink-0 rounded-lg object-cover ring-1 ring-black/10"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-black text-[#0B1F17] dark:text-white">
                        {active.listingContext.title}
                      </p>
                      <p className="truncate text-[10.5px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                        {active.listingContext.subtitle}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#064E3B] px-2.5 py-1 text-[10px] font-extrabold text-white">
                      View ↗
                    </span>
                  </a>
                ) : null}

                {/* Messages Timeline */}
                <div
                  ref={timelineRef}
                  className="flex-1 space-y-3 overflow-y-auto bg-[#F3F5EE]/45 p-4 dark:bg-[#091812]"
                >
                  {active.messages.map((m) => {
                    // System messages always centered
                    if (m.messageType === 'system') {
                      return (
                        <div key={m.id} className="flex justify-center">
                          <span className="rounded-full border border-[#E2E7DC] bg-white px-3 py-1 text-[10.5px] font-semibold text-[#5F6E66] shadow-sm dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#8FA49A]">
                            {m.text}
                          </span>
                        </div>
                      );
                    }

                    const isSent = m.senderRole === 'partner';

                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isSent ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 shadow-sm ${
                            isSent
                              ? 'rounded-br-md bg-[#064E3B] text-white'
                              : 'rounded-bl-md border border-[#F59E0B]/40 bg-[#FEF3C7] text-[#0B1F17] dark:border-[#F59E0B]/40 dark:bg-[#F59E0B]/20 dark:text-[#FEF3C7]'
                          }`}
                        >
                          {/* Photo / Video Attachment */}
                          {m.attachment ? (
                            <div className="mb-2 overflow-hidden rounded-xl">
                              {m.attachment.kind === 'video' ? (
                                <video
                                  src={resolveExternalUrl(webUrl, m.attachment.url)}
                                  controls
                                  className="max-h-56 w-full rounded-xl bg-black"
                                />
                              ) : (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={resolveExternalUrl(webUrl, m.attachment.url)}
                                  alt=""
                                  className="max-h-56 w-full rounded-xl object-cover"
                                />
                              )}
                            </div>
                          ) : null}

                          {/* Message Text */}
                          {m.text ? (
                            <p className="whitespace-pre-wrap break-words text-[12.5px] leading-relaxed">
                              {m.text}
                            </p>
                          ) : null}

                          {/* Pinterest-style Visual Listing Card */}
                          {m.linkPreview ? (
                            <a
                              href={resolveExternalUrl(webUrl, m.linkPreview.href)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`mt-1.5 block w-56 overflow-hidden rounded-2xl border shadow-sm transition hover:opacity-95 sm:w-64 ${
                                isSent
                                  ? 'border-white/20 bg-white/10 text-white'
                                  : 'border-[#F59E0B]/35 bg-white text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white'
                              }`}
                            >
                              <div className="relative h-32 w-full overflow-hidden bg-[#0B1F17]/10">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={m.linkPreview.imageUrl}
                                  alt={m.linkPreview.title}
                                  className="h-full w-full object-cover"
                                />
                                <span className="absolute left-2 top-2 rounded-full bg-[#0B1F17]/75 px-2 py-0.5 text-[9.5px] font-extrabold text-[#F59E0B] backdrop-blur-sm">
                                  AfroLink
                                </span>
                              </div>
                              <div className="space-y-0.5 p-2.5">
                                <p className="line-clamp-1 text-xs font-black">
                                  {m.linkPreview.title}
                                </p>
                                <p className="line-clamp-1 text-[10.5px] opacity-75">
                                  {m.linkPreview.subtitle}
                                </p>
                                <p
                                  className={`pt-1 text-[10.5px] font-extrabold ${
                                    isSent
                                      ? 'text-[#F59E0B]'
                                      : 'text-[#064E3B] dark:text-[#34D399]'
                                  }`}
                                >
                                  Open listing ↗
                                </p>
                              </div>
                            </a>
                          ) : !m.text && !m.attachment ? (
                            <p className="text-xs italic opacity-75">Listing card unavailable</p>
                          ) : null}

                          {/* Timestamp + Delivery / Read ticks */}
                          <div
                            className={`mt-1 flex items-center justify-end gap-1 text-[9.5px] ${
                              isSent
                                ? 'text-white/75'
                                : 'text-[#0B1F17]/65 dark:text-[#FEF3C7]/75'
                            }`}
                          >
                            <span>{m.createdAt.slice(11, 16)}</span>
                            {isSent ? (
                              <span
                                className={m.readAt ? 'font-black text-[#F59E0B]' : ''}
                                title={m.readAt ? 'Read' : 'Delivered'}
                              >
                                {m.readAt ? '✓✓' : '✓'}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* WhatsApp Business Slash-Command Quick Replies Popover */}
                {showSlashPopover ? (
                  <div className="mx-3 mb-1 max-h-56 overflow-y-auto rounded-2xl border border-[#E2E7DC] bg-white shadow-xl dark:border-[#223D32] dark:bg-[#0D2119]">
                    <div className="flex items-center justify-between border-b border-[#F3F5EE] px-3 py-2 dark:border-[#223D32]">
                      <span className="text-[11px] font-black text-[#064E3B] dark:text-[#F59E0B]">
                        Quick Replies (FAQ)
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSlashPickerOpen(false);
                            setFaqPanelOpen(true);
                          }}
                          className="text-[10.5px] font-extrabold text-[#064E3B] hover:underline dark:text-[#34D399]"
                        >
                          Manage FAQs
                        </button>
                        <button
                          type="button"
                          onClick={() => setSlashPickerOpen(false)}
                          className="text-xs font-black text-[#5F6E66] hover:text-[#0B1F17] dark:text-[#8FA49A]"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                    {filteredFaqs.length === 0 ? (
                      <p className="p-4 text-center text-[11px] text-[#5F6E66] dark:text-[#8FA49A]">
                        No matching shortcut.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#F3F5EE] dark:divide-[#223D32]">
                        {filteredFaqs.map((faq) => (
                          <div
                            key={faq.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 transition hover:bg-[#F3F5EE]/80 dark:hover:bg-[#12271F]"
                          >
                            <button
                              type="button"
                              onClick={() => insertFaqIntoDraft(faq)}
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="flex items-center gap-2">
                                <span className="rounded bg-[#064E3B] px-1.5 py-0.5 font-mono text-[10px] font-black text-[#F59E0B]">
                                  /{faq.shortcut}
                                </span>
                                <span className="truncate font-extrabold text-[#0B1F17] dark:text-white">
                                  {faq.title}
                                </span>
                              </div>
                              <p className="mt-0.5 line-clamp-1 text-[10.5px] text-[#5F6E66] dark:text-[#8FA49A]">
                                {faq.body}
                              </p>
                            </button>
                            <button
                              type="button"
                              disabled={sending}
                              onClick={() => void sendText(faq.body)}
                              className="shrink-0 rounded-lg bg-[#064E3B] px-2.5 py-1 text-[10.5px] font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-50"
                            >
                              Send
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : null}

                {/* Composer */}
                <form
                  onSubmit={handleFormSubmit}
                  className="flex items-end gap-2 border-t border-[#E2E7DC] bg-white p-3 dark:border-[#223D32] dark:bg-[#12271F]"
                >
                  <button
                    type="button"
                    onClick={() => setSlashPickerOpen((prev) => !prev)}
                    title="Insert FAQ Quick Reply (/)"
                    className={`inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border px-2.5 text-xs font-black transition ${
                      showSlashPopover
                        ? 'border-[#064E3B] bg-[#064E3B] text-[#F59E0B]'
                        : 'border-[#E2E7DC] bg-[#F3F5EE]/80 text-[#064E3B] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F59E0B]'
                    }`}
                  >
                    <span>/</span>
                    <span className="hidden sm:inline">FAQ</span>
                  </button>

                  <textarea
                    ref={inputRef}
                    rows={1}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                        e.preventDefault();
                        void sendText(draft);
                      }
                    }}
                    placeholder="Type a message or / for FAQ quick replies…"
                    className="max-h-[144px] min-h-[40px] flex-1 resize-none rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3.5 py-2.5 text-xs leading-relaxed text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                  />

                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    aria-label="Send message"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#064E3B] text-white transition hover:bg-[#053F30] disabled:opacity-45"
                  >
                    <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                      <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
                    </svg>
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
