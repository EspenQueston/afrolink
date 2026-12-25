'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import type { PublicLocale } from '@afrolink/i18n';
import type { ChatMessageDto } from '@/lib/chat-service';

interface ConversationSummary {
  id: string;
  role: 'buyer' | 'partner';
  counterpartName: string;
  avatarUrl: string | null;
  listingSlug: string | null;
  lastMessagePreview: string;
  lastMessageAt: string;
  unreadCount: number;
  encrypted: boolean;
}

interface QuickPlaceOption {
  slug: string;
  title: string;
  cityCode: string;
  categoryKey: string;
}

const EMOJI_PALETTE = [
  '👋', '🙏', '👍', '✅', '📦', '✈️', '🚢', '🏨',
  '🍽️', '📍', '💰', '📄', '🤝', '🔥', '⭐', '❤️'
] as const;

const QUICK_REACTIONS = ['👍', '✅', '❤️'] as const;

function formatMsgTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function EncryptedChatWorkspace({
  locale,
  initialWithSlug = null,
  quickPlaces
}: {
  locale: PublicLocale;
  initialWithSlug?: string | null;
  quickPlaces: QuickPlaceOption[];
}) {
  const isEn = locale === 'en';
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageDto[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [activeListingCtx, setActiveListingCtx] = useState<{
    slug: string;
    title: string;
    subtitle: string;
    imageUrl: string;
    categoryKey?: string;
  } | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [searchConv, setSearchConv] = useState('');

  // Composer state
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessageDto | null>(null);
  const [pendingMedia, setPendingMedia] = useState<{
    url: string;
    mime: string;
    sizeBytes: number;
    kind: 'image' | 'video';
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [placePickerOpen, setPlacePickerOpen] = useState(false);
  const [activeActionMsgId, setActiveActionMsgId] = useState<string | null>(null);
  const [expandedReactMsgId, setExpandedReactMsgId] = useState<string | null>(null);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [lightboxMedia, setLightboxMedia] = useState<{ url: string; kind: 'image' | 'video' } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const maxHeight = 144;
    const nextHeight = Math.min(Math.max(el.scrollHeight, 40), maxHeight);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }, [draft, activeId]);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const initializedWithSlug = useRef(false);

  const showToast = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast((cur) => (cur === text ? null : cur)), 3200);
  };

  const loadConversations = useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/chat/conversations?locale=${locale}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { items?: ConversationSummary[] };
      const list = data.items ?? [];
      setConversations(list);
      setActiveId((prev) => prev ?? (list[0]?.id ?? null));
    } finally {
      setLoadingList(false);
    }
  }, [locale]);

  const loadMessages = useCallback(
    async (convId: string, markRead = true) => {
      try {
        const res = await fetch(`/api/v1/chat/${encodeURIComponent(convId)}/messages?locale=${locale}`, {
          cache: 'no-store'
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          conversation?: {
            listingContext?: {
              slug: string;
              title: string;
              subtitle: string;
              imageUrl: string;
              categoryKey?: string;
            } | null;
          };
          messages?: ChatMessageDto[];
        };
        if (data.conversation && 'listingContext' in data.conversation) {
          setActiveListingCtx(data.conversation.listingContext ?? null);
        }
        setMessages(data.messages ?? []);
        if (markRead) {
          void fetch(`/api/v1/chat/${encodeURIComponent(convId)}/read`, { method: 'POST' });
        }
      } finally {
        setLoadingMsgs(false);
      }
    },
    [locale]
  );

  const startOrOpenConversation = useCallback(
    async (listingSlug: string) => {
      const res = await fetch('/api/v1/chat/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingSlug })
      });
      if (!res.ok) return;
      const data = (await res.json()) as { conversation?: { id: string } };
      if (data.conversation?.id) {
        setNewChatOpen(false);
        await loadConversations();
        setActiveId(data.conversation.id);
        setLoadingMsgs(true);
        await loadMessages(data.conversation.id, true);
      }
    },
    [loadConversations, loadMessages]
  );

  // Initial load + optional ?with=<slug> auto-open
  useEffect(() => {
    void (async () => {
      await loadConversations();
      if (initialWithSlug && !initializedWithSlug.current) {
        initializedWithSlug.current = true;
        await startOrOpenConversation(initialWithSlug);
      }
    })();
  }, [initialWithSlug, loadConversations, startOrOpenConversation]);

  // Load messages when active conversation changes + live 3s sync when tab visible
  useEffect(() => {
    if (!activeId) return;
    setBannerDismissed(false);
    setLoadingMsgs(true);
    void loadMessages(activeId, true);

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadMessages(activeId, true);
        void loadConversations();
      }
    }, 3500);
    return () => window.clearInterval(interval);
  }, [activeId, loadMessages, loadConversations]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const handleUploadFile = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/v1/chat/media', { method: 'POST', body: fd });
      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        mime?: string;
        sizeBytes?: number;
        kind?: 'image' | 'video';
        message?: string;
      };
      if (!res.ok || !data.url || !data.mime || !data.kind) {
        showToast(data.message ?? (isEn ? 'Unsupported media file.' : 'Fichier média non pris en charge.'));
        return;
      }
      setPendingMedia({
        url: data.url,
        mime: data.mime,
        sizeBytes: data.sizeBytes ?? file.size,
        kind: data.kind
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!activeId || sending) return;
    const text = draft.trim();
    if (!text && !pendingMedia) return;

    setSending(true);
    setEmojiOpen(false);
    setAttachMenuOpen(false);
    setPlacePickerOpen(false);
    try {
      const res = await fetch(`/api/v1/chat/${encodeURIComponent(activeId)}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          replyToMessageId: replyTo?.id ?? null,
          attachmentUrl: pendingMedia?.url ?? null,
          attachmentMime: pendingMedia?.mime ?? null,
          attachmentSizeBytes: pendingMedia?.sizeBytes ?? null,
          locale
        })
      });
      if (!res.ok) {
        showToast(isEn ? 'Could not send message.' : 'Envoi impossible.');
        return;
      }
      const data = (await res.json()) as { message?: ChatMessageDto };
      if (data.message) {
        setMessages((prev) => [...prev, data.message!]);
      }
      setDraft('');
      setReplyTo(null);
      setPendingMedia(null);
      void loadConversations();
    } finally {
      setSending(false);
    }
  };

  const handleRecall = async (msgId: string) => {
    if (!activeId) return;
    const res = await fetch(
      `/api/v1/chat/${encodeURIComponent(activeId)}/messages/${encodeURIComponent(msgId)}/recall`,
      { method: 'POST' }
    );
    const data = (await res.json().catch(() => ({}))) as { recalledAt?: string; message?: string };
    if (!res.ok) {
      showToast(
        isEn ? 'Recall expired (5 min max).' : 'Délai de rappel dépassé (5 min max).'
      );
      return;
    }
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              text: '',
              attachment: null,
              linkPreview: null,
              recalledAt: data.recalledAt ?? new Date().toISOString(),
              canRecall: false
            }
          : m
      )
    );
    void loadConversations();
  };

  const handleReact = async (msgId: string, emoji: string) => {
    if (!activeId) return;
    setActiveActionMsgId(null);
    setExpandedReactMsgId(null);
    const res = await fetch(
      `/api/v1/chat/${encodeURIComponent(activeId)}/messages/${encodeURIComponent(msgId)}/react`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emoji })
      }
    );
    if (!res.ok) return;
    const data = (await res.json()) as { reactions?: Record<string, string[]> };
    if (data.reactions) {
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, reactions: data.reactions! } : m))
      );
    }
  };

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId]
  );

  const filteredConversations = useMemo(() => {
    const q = searchConv.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.counterpartName.toLowerCase().includes(q) ||
        c.lastMessagePreview.toLowerCase().includes(q)
    );
  }, [conversations, searchConv]);

  const quickReplies = isEn
    ? ['Rates & availability?', 'Warehouse address?', 'Pay on delivery?']
    : ['Tarifs & disponibilité ?', 'Adresse entrepôt ?', 'Paiement à l’arrivée ?'];

  return (
    <div className="mx-auto flex h-[calc(100dvh-146px)] min-h-[420px] max-w-6xl overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white shadow-sm dark:border-[#223D32] dark:bg-[#0B1D16] md:h-[calc(100dvh-96px)] md:min-h-[520px]">
      {/* LEFT PANE: Conversations List */}
      <aside
        className={`${
          activeId ? 'hidden lg:flex' : 'flex'
        } w-full flex-col border-r border-[#E2E7DC] bg-[#F3F5EE]/50 dark:border-[#223D32] dark:bg-[#091812] lg:w-[320px] lg:shrink-0`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-[#E2E7DC] p-3.5 dark:border-[#223D32]">
          <div className="flex items-center gap-2">
            <h1 className="text-base font-black text-[#0B1F17] dark:text-white">
              {isEn ? 'Messages' : 'Messagerie'}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setNewChatOpen((v) => !v)}
            className="rounded-full bg-[#064E3B] px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#053F30]"
          >
            {isEn ? '+ New' : '+ Nouveau'}
          </button>
        </div>

        {newChatOpen ? (
          <div className="border-b border-[#E2E7DC] bg-white p-3 dark:border-[#223D32] dark:bg-[#0D2119]">
            <p className="mb-2 text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn ? 'Start encrypted chat' : 'Démarrer une discussion'}
            </p>
            <div className="max-h-48 space-y-1.5 overflow-y-auto">
              {quickPlaces.slice(0, 12).map((p) => (
                <button
                  key={p.slug}
                  type="button"
                  onClick={() => void startOrOpenConversation(p.slug)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/60 px-2.5 py-2 text-left text-xs hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812]"
                >
                  <span className="truncate font-bold text-[#0B1F17] dark:text-white">{p.title}</span>
                  <span className="shrink-0 text-[10px] font-bold uppercase text-[#064E3B] dark:text-[#34D399]">
                    {p.cityCode}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="p-2.5">
          <input
            value={searchConv}
            onChange={(e) => setSearchConv(e.target.value)}
            placeholder={isEn ? 'Search conversations…' : 'Rechercher une discussion…'}
            className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-xs font-medium text-[#0B1F17] outline-none focus:border-[#064E3B] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
          />
        </div>

        <div className="flex-1 overflow-y-auto px-2 pb-3">
          {loadingList ? (
            <p className="py-10 text-center text-xs font-semibold text-[#5F6E66]">…</p>
          ) : filteredConversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 px-4 py-12 text-center">
              <p className="text-xs font-bold text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? 'No encrypted conversations yet.' : 'Aucune discussion active.'}
              </p>
              <button
                type="button"
                onClick={() => setNewChatOpen(true)}
                className="rounded-full bg-[#064E3B] px-4 py-2 text-xs font-extrabold text-white"
              >
                {isEn ? '+ Contact a partner' : '+ Contacter un partenaire'}
              </button>
            </div>
          ) : (
            <div className="space-y-1">
              {filteredConversations.map((c) => {
                const selected = c.id === activeId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveId(c.id)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left transition ${
                      selected
                        ? 'bg-[#064E3B] text-white'
                        : 'hover:bg-white dark:hover:bg-[#0D2119]'
                    }`}
                  >
                    {c.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={c.avatarUrl}
                        alt=""
                        className="h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-black/10"
                      />
                    ) : (
                      <span
                        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                          selected ? 'bg-white/15 text-[#F59E0B]' : 'bg-[#064E3B] text-[#F59E0B]'
                        }`}
                      >
                        {c.counterpartName.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`truncate text-xs font-black ${
                            selected ? 'text-white' : 'text-[#0B1F17] dark:text-white'
                          }`}
                        >
                          {c.counterpartName}
                        </p>
                        <span
                          className={`shrink-0 text-[10px] font-semibold ${
                            selected ? 'text-white/75' : 'text-[#5F6E66] dark:text-[#8FA49A]'
                          }`}
                        >
                          {formatMsgTime(c.lastMessageAt)}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p
                          className={`truncate text-[11px] ${
                            selected ? 'text-white/80' : 'text-[#5F6E66] dark:text-[#8FA49A]'
                          }`}
                        >
                          {c.lastMessagePreview}
                        </p>
                        {c.unreadCount > 0 && !selected ? (
                          <span className="inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full bg-[#F59E0B] px-1 text-[10px] font-black text-[#0B1F17]">
                            {c.unreadCount}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* RIGHT PANE: Active Encrypted Thread */}
      <section
        className={`${
          activeId ? 'flex' : 'hidden lg:flex'
        } min-w-0 flex-1 flex-col bg-white dark:bg-[#0B1D16]`}
      >
        {!activeConv ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3F5EE] text-xl dark:bg-[#091812]">
              🔒
            </span>
            <p className="text-sm font-black text-[#0B1F17] dark:text-white">
              {isEn ? 'AfroLink Encrypted Messaging' : 'Messagerie chiffrée AfroLink'}
            </p>
            <button
              type="button"
              onClick={() => setNewChatOpen(true)}
              className="rounded-full bg-[#064E3B] px-5 py-2 text-xs font-extrabold text-white"
            >
              {isEn ? '+ Start a conversation' : '+ Démarrer une discussion'}
            </button>
          </div>
        ) : (
          <>
            {/* Thread Header */}
            <header className="flex items-center justify-between gap-3 border-b border-[#E2E7DC] px-3.5 py-3 dark:border-[#223D32]">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveId(null)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E7DC] text-sm font-black text-[#0B1F17] dark:border-[#223D32] dark:text-white lg:hidden"
                  aria-label="Back"
                >
                  ←
                </button>
                <div className="min-w-0">
                  <p className="truncate text-sm font-black text-[#0B1F17] dark:text-white">
                    {activeConv.counterpartName}
                  </p>
                  <p className="text-[10px] font-bold text-[#064E3B] dark:text-[#34D399]">
                    🔒 {isEn ? 'Encrypted conversation' : 'Conversation chiffrée'}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {activeConv.listingSlug ? (
                  <Link
                    href={`/${locale}/places/${activeConv.listingSlug}`}
                    className="rounded-full border border-[#E2E7DC] px-3 py-1 text-[11px] font-extrabold text-[#064E3B] hover:border-[#064E3B] dark:border-[#223D32] dark:text-[#34D399]"
                  >
                    {isEn ? 'View listing ↗' : 'Voir la fiche ↗'}
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    void fetch(`/api/v1/chat/${encodeURIComponent(activeConv.id)}/report`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        reason: 'Conversation flagged by user from Web/PWA.'
                      })
                    }).then((r) => {
                      if (r.ok) {
                        showToast(
                          isEn
                            ? 'Reported to AfroLink moderation.'
                            : 'Signalé à la modération AfroLink.'
                        );
                      }
                    });
                  }}
                  className="rounded-full border border-[#E2E7DC] px-2.5 py-1 text-[11px] font-bold text-[#5F6E66] hover:border-[#B91C1C] hover:text-[#B91C1C] dark:border-[#223D32] dark:text-[#8FA49A]"
                >
                  {isEn ? 'Report' : 'Signaler'}
                </button>
              </div>
            </header>

            {toast ? (
              <div className="bg-[#0B1F17] px-4 py-2 text-center text-xs font-bold text-[#F59E0B]">
                {toast}
              </div>
            ) : null}

            {/* Taobao / Pinduoduo-style Pinned Listing Context Banner */}
            {activeListingCtx && !bannerDismissed ? (
              <div className="flex items-center gap-3 border-b border-[#E2E7DC] bg-[#F3F5EE]/90 px-3.5 py-2 dark:border-[#223D32] dark:bg-[#091812]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeListingCtx.imageUrl}
                  alt=""
                  className="h-11 w-11 shrink-0 rounded-xl object-cover ring-1 ring-black/10"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-black text-[#0B1F17] dark:text-white">
                    {activeListingCtx.title}
                  </p>
                  <p className="truncate text-[10.5px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                    {activeListingCtx.subtitle}
                  </p>
                </div>
                <Link
                  href={`/${locale}/places/${activeListingCtx.slug}`}
                  className="shrink-0 rounded-full bg-[#064E3B] px-3 py-1 text-[11px] font-extrabold text-white transition hover:bg-[#053F30]"
                >
                  {isEn ? 'View ↗' : 'Voir ↗'}
                </Link>
                <button
                  type="button"
                  onClick={() => setBannerDismissed(true)}
                  aria-label="Fermer"
                  className="text-xs font-black text-[#5F6E66] hover:text-[#0B1F17] dark:text-[#8FA49A]"
                >
                  ×
                </button>
              </div>
            ) : null}

            {/* Messages Timeline */}
            <div className="flex-1 space-y-3 overflow-y-auto bg-[#F3F5EE]/40 p-3.5 dark:bg-[#07140F]/60">
              {loadingMsgs && messages.length === 0 ? (
                <p className="py-12 text-center text-xs font-semibold text-[#5F6E66]">…</p>
              ) : (
                messages.map((m) => {
                  if (m.messageType === 'system') {
                    return (
                      <div key={m.id} className="flex justify-center">
                        <span className="rounded-full border border-[#E2E7DC] bg-white px-3 py-1 text-[10px] font-bold text-[#5F6E66] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-[#8FA49A]">
                          {m.text}
                        </span>
                      </div>
                    );
                  }

                  const reactionEntries = Object.entries(m.reactions ?? {}).filter(
                    ([, users]) => users.length > 0
                  );

                  return (
                    <div
                      key={m.id}
                      id={`msg-${m.id}`}
                      className={`group flex flex-col ${m.isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        onClick={() => {
                          if (m.recalledAt) return;
                          setActiveActionMsgId((cur) => (cur === m.id ? null : m.id));
                          setExpandedReactMsgId(null);
                        }}
                        className={`max-w-[84%] cursor-pointer rounded-2xl px-3.5 py-2.5 shadow-sm sm:max-w-[70%] ${
                          m.recalledAt
                            ? 'cursor-default border border-dashed border-[#CBD5CD] bg-white/70 text-[#5F6E66] italic dark:border-[#223D32] dark:bg-[#0D2119]/60 dark:text-[#8FA49A]'
                            : m.isMine
                              ? 'rounded-br-md bg-[#064E3B] text-white'
                              : 'rounded-bl-md border border-[#F59E0B]/40 bg-[#FEF3C7] text-[#0B1F17] dark:border-[#F59E0B]/40 dark:bg-[#F59E0B]/20 dark:text-[#FEF3C7]'
                        }`}
                      >
                        {/* Quoted Reply Snippet */}
                        {m.replyTo ? (
                          <button
                            type="button"
                            onClick={() => {
                              document
                                .getElementById(`msg-${m.replyTo!.id}`)
                                ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            }}
                            className={`mb-2 block w-full rounded-xl border-l-2 px-2.5 py-1.5 text-left text-[11px] ${
                              m.isMine
                                ? 'border-[#F59E0B] bg-white/10 text-white/90'
                                : 'border-[#064E3B] bg-[#F3F5EE] text-[#4B5B53] dark:bg-[#091812] dark:text-[#C2D1C9]'
                            }`}
                          >
                            <p className="font-extrabold">{m.replyTo.senderName}</p>
                            <p className="truncate opacity-85">{m.replyTo.snippet}</p>
                          </button>
                        ) : null}

                        {/* Photo / Video Attachment */}
                        {m.attachment ? (
                          <div className="mb-2 overflow-hidden rounded-xl">
                            {m.attachment.kind === 'video' ? (
                              <video
                                src={m.attachment.url}
                                controls
                                className="max-h-64 w-full rounded-xl bg-black"
                              />
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setLightboxMedia({ url: m.attachment!.url, kind: 'image' })
                                }
                                className="block w-full"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={m.attachment.url}
                                  alt=""
                                  className="max-h-64 w-full rounded-xl object-cover"
                                />
                              </button>
                            )}
                          </div>
                        ) : null}

                        {/* Message Text or Recalled Notice */}
                        {m.recalledAt ? (
                          <p className="text-xs">
                            {isEn ? 'Message recalled' : 'Message retiré'}
                          </p>
                        ) : m.text ? (
                          <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed">
                            {m.text}
                          </p>
                        ) : null}

                        {/* Direct AfroLink Pinterest-style Visual Listing Card */}
                        {m.linkPreview ? (
                          <Link
                            href={m.linkPreview.href}
                            onClick={(e) => e.stopPropagation()}
                            className={`mt-1.5 block w-56 overflow-hidden rounded-2xl border shadow-sm transition hover:opacity-95 sm:w-64 ${
                              m.isMine
                                ? 'border-white/20 bg-white/10 text-white'
                                : 'border-[#F59E0B]/35 bg-white text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white'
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
                              <p className="line-clamp-1 text-xs font-black">{m.linkPreview.title}</p>
                              <p className="line-clamp-1 text-[10.5px] opacity-80">
                                {m.linkPreview.subtitle}
                              </p>
                              <p
                                className={`pt-1 text-[10.5px] font-extrabold ${
                                  m.isMine ? 'text-[#F59E0B]' : 'text-[#064E3B] dark:text-[#34D399]'
                                }`}
                              >
                                {isEn ? 'Open listing ↗' : 'Voir la fiche ↗'}
                              </p>
                            </div>
                          </Link>
                        ) : null}

                        {/* Timestamp + Delivery (✓) / Read (✓✓) Receipt */}
                        <div
                          className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                            m.isMine ? 'text-white/75' : 'text-[#5F6E66] dark:text-[#8FA49A]'
                          }`}
                        >
                          <span>{formatMsgTime(m.createdAt)}</span>
                          {m.isMine && !m.recalledAt ? (
                            <span
                              title={
                                m.readAt
                                  ? isEn
                                    ? 'Read'
                                    : 'Lu'
                                  : isEn
                                    ? 'Delivered'
                                    : 'Envoyé'
                              }
                              className={`font-black ${m.readAt ? 'text-[#F59E0B]' : 'text-white/70'}`}
                            >
                              {m.readAt ? '✓✓' : '✓'}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      {/* Existing Reactions (compact pills) */}
                      {!m.recalledAt && reactionEntries.length > 0 ? (
                        <div className="mt-1 flex flex-wrap items-center gap-1 px-1">
                          {reactionEntries.map(([emoji, users]) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => void handleReact(m.id, emoji)}
                              className="inline-flex items-center gap-1 rounded-full border border-[#E2E7DC] bg-white px-2 py-0.5 text-[11px] font-bold shadow-xs dark:border-[#223D32] dark:bg-[#0D2119]"
                            >
                              <span>{emoji}</span>
                              <span className="text-[10px] text-[#5F6E66]">{users.length}</span>
                            </button>
                          ))}
                        </div>
                      ) : null}

                      {/* On-Demand Action Popover (Hidden until user clicks/taps the message) */}
                      {!m.recalledAt && activeActionMsgId === m.id ? (
                        <div className="mt-1.5 flex flex-col gap-1.5 rounded-2xl border border-[#E2E7DC] bg-white p-2 shadow-md dark:border-[#223D32] dark:bg-[#0D2119]">
                          <div className="flex items-center gap-1.5">
                            {QUICK_REACTIONS.map((em) => (
                              <button
                                key={em}
                                type="button"
                                onClick={() => void handleReact(m.id, em)}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-sm transition hover:scale-110 hover:bg-[#F3F5EE] dark:hover:bg-[#091812]"
                              >
                                {em}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedReactMsgId((cur) => (cur === m.id ? null : m.id))
                              }
                              title={isEn ? 'More reactions' : 'Plus de réactions'}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#E2E7DC] text-xs font-black text-[#064E3B] hover:bg-[#F3F5EE] dark:border-[#223D32] dark:text-[#34D399]"
                            >
                              +
                            </button>
                            <span className="mx-0.5 h-4 w-px bg-[#E2E7DC] dark:bg-[#223D32]" />
                            <button
                              type="button"
                              onClick={() => {
                                setReplyTo(m);
                                setActiveActionMsgId(null);
                              }}
                              className="rounded-full px-2 py-1 text-[11px] font-extrabold text-[#0B1F17] hover:bg-[#F3F5EE] dark:text-white dark:hover:bg-[#091812]"
                            >
                              ↩ {isEn ? 'Quote' : 'Citer'}
                            </button>
                            {m.canRecall ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveActionMsgId(null);
                                  void handleRecall(m.id);
                                }}
                                className="rounded-full px-2 py-1 text-[11px] font-extrabold text-[#B91C1C] hover:bg-red-50"
                              >
                                {isEn ? 'Recall' : 'Rappeler'}
                              </button>
                            ) : null}
                          </div>
                          {expandedReactMsgId === m.id ? (
                            <div className="grid grid-cols-8 gap-1 border-t border-[#E2E7DC] pt-1.5 dark:border-[#223D32]">
                              {EMOJI_PALETTE.map((em) => (
                                <button
                                  key={em}
                                  type="button"
                                  onClick={() => void handleReact(m.id, em)}
                                  className="rounded-lg py-1 text-base hover:bg-[#F3F5EE] dark:hover:bg-[#091812]"
                                >
                                  {em}
                                </button>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {/* Quick B2B Chips when conversation is fresh */}
            {messages.length <= 2 ? (
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto border-t border-[#E2E7DC] bg-[#F3F5EE]/50 px-3 py-2 dark:border-[#223D32] dark:bg-[#091812]">
                {quickReplies.map((qr) => (
                  <button
                    key={qr}
                    type="button"
                    onClick={() => setDraft(qr)}
                    className="shrink-0 rounded-full border border-[#E2E7DC] bg-white px-3 py-1 text-[11px] font-bold text-[#064E3B] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-[#34D399]"
                  >
                    {qr}
                  </button>
                ))}
              </div>
            ) : null}

            {/* Active Quote Bar */}
            {replyTo ? (
              <div className="flex items-center justify-between gap-2 border-t border-[#E2E7DC] bg-[#F3F5EE] px-3.5 py-2 text-xs dark:border-[#223D32] dark:bg-[#091812]">
                <div className="min-w-0 border-l-2 border-[#064E3B] pl-2.5">
                  <p className="text-[10px] font-extrabold text-[#064E3B] dark:text-[#34D399]">
                    {isEn ? 'Replying to' : 'Citation'} · {replyTo.senderName}
                  </p>
                  <p className="truncate text-[11px] text-[#5F6E66] dark:text-[#C2D1C9]">
                    {replyTo.text || (replyTo.attachment?.kind === 'video' ? '🎬 Vidéo' : '📷 Photo')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReplyTo(null)}
                  className="text-sm font-black text-[#5F6E66]"
                >
                  ×
                </button>
              </div>
            ) : null}

            {/* Pending Media Preview */}
            {pendingMedia ? (
              <div className="flex items-center justify-between gap-3 border-t border-[#E2E7DC] bg-[#F3F5EE] px-3.5 py-2 dark:border-[#223D32] dark:bg-[#091812]">
                <div className="flex items-center gap-2.5">
                  {pendingMedia.kind === 'image' ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={pendingMedia.url} alt="" className="h-10 w-10 rounded-lg object-cover" />
                  ) : (
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#064E3B] text-white">
                      🎬
                    </span>
                  )}
                  <span className="text-xs font-bold text-[#0B1F17] dark:text-white">
                    {pendingMedia.kind === 'video' ? 'Vidéo prête' : 'Photo prête'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingMedia(null)}
                  className="text-xs font-extrabold text-[#B91C1C]"
                >
                  {isEn ? 'Remove' : 'Retirer'}
                </button>
              </div>
            ) : null}

            {/* Emoji Picker Popover */}
            {emojiOpen ? (
              <div className="grid grid-cols-8 gap-1 border-t border-[#E2E7DC] bg-white p-2.5 dark:border-[#223D32] dark:bg-[#0D2119]">
                {EMOJI_PALETTE.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setDraft((d) => `${d}${em}`)}
                    className="rounded-lg py-1.5 text-lg hover:bg-[#F3F5EE] dark:hover:bg-[#091812]"
                  >
                    {em}
                  </button>
                ))}
              </div>
            ) : null}

            {/* Internal AfroLink Place Link Picker — 2-column grid sending direct visual card */}
            {placePickerOpen ? (
              <div className="grid max-h-44 grid-cols-2 gap-1.5 overflow-y-auto border-t border-[#E2E7DC] bg-white p-2.5 dark:border-[#223D32] dark:bg-[#0D2119]">
                {quickPlaces.slice(0, 10).map((p) => (
                  <button
                    key={p.slug}
                    type="button"
                    onClick={() => {
                      setPlacePickerOpen(false);
                      if (!activeId) return;
                      void fetch(`/api/v1/chat/${encodeURIComponent(activeId)}/messages`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ text: `/${locale}/places/${p.slug}`, locale })
                      }).then(async (res) => {
                        if (res.ok) {
                          const data = (await res.json()) as { message?: ChatMessageDto };
                          if (data.message) setMessages((prev) => [...prev, data.message!]);
                          void loadConversations();
                        }
                      });
                    }}
                    className="flex items-center gap-1.5 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-2.5 py-2 text-left text-xs transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812]"
                  >
                    <span className="truncate font-bold text-[#0B1F17] dark:text-white">{p.title}</span>
                    <span className="ml-auto shrink-0 text-[10px] font-black text-[#064E3B] dark:text-[#34D399]">
                      ↗
                    </span>
                  </button>
                ))}
              </div>
            ) : null}

            {/* "+" Attachment Menu Tray (Photo/Video · Camera · Share AfroLink Listing) */}
            {attachMenuOpen ? (
              <div className="grid grid-cols-3 gap-2 border-t border-[#E2E7DC] bg-white p-3 dark:border-[#223D32] dark:bg-[#0D2119]">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => {
                    setAttachMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="flex flex-col items-center gap-1 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 py-2.5 text-xs font-extrabold text-[#0B1F17] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                >
                  <span className="text-lg">🖼️</span>
                  <span>{isEn ? 'Photo / Video' : 'Photo / Vidéo'}</span>
                </button>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => {
                    setAttachMenuOpen(false);
                    cameraInputRef.current?.click();
                  }}
                  className="flex flex-col items-center gap-1 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 py-2.5 text-xs font-extrabold text-[#0B1F17] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                >
                  <span className="text-lg">📷</span>
                  <span>{isEn ? 'Camera' : 'Caméra'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAttachMenuOpen(false);
                    setPlacePickerOpen(true);
                  }}
                  className="flex flex-col items-center gap-1 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 py-2.5 text-xs font-extrabold text-[#0B1F17] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                >
                  <span className="text-lg">🔗</span>
                  <span>{isEn ? 'Share link' : 'Lien AfroLink'}</span>
                </button>
              </div>
            ) : null}

            {/* Composer Bar (WhatsApp-clean: Emoji + "+" + multiline textarea + crisp 36px Send icon) */}
            <form
              onSubmit={handleSend}
              className="flex items-end gap-2 border-t border-[#E2E7DC] bg-white px-2.5 py-2 dark:border-[#223D32] dark:bg-[#0B1D16]"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void handleUploadFile(f);
                }}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*,video/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void handleUploadFile(f);
                }}
              />

              <button
                type="button"
                onClick={() => {
                  setEmojiOpen((v) => !v);
                  setAttachMenuOpen(false);
                  setPlacePickerOpen(false);
                }}
                title="Emojis"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E2E7DC] text-base hover:border-[#064E3B] dark:border-[#223D32]"
              >
                😊
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={() => {
                  setAttachMenuOpen((v) => !v);
                  setEmojiOpen(false);
                  setPlacePickerOpen(false);
                }}
                title={isEn ? 'Attachments' : 'Pièces jointes'}
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-base font-black transition disabled:opacity-50 ${
                  attachMenuOpen
                    ? 'border-[#064E3B] bg-[#064E3B] text-white'
                    : 'border-[#E2E7DC] text-[#064E3B] hover:border-[#064E3B] dark:border-[#223D32] dark:text-[#34D399]'
                }`}
              >
                {uploading ? '…' : '+'}
              </button>

              <textarea
                ref={composerRef}
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  // Enter inserts a newline; only Ctrl/Cmd+Enter or the Send button submits
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder={isEn ? 'Message…' : 'Écrire un message…'}
                className="max-h-[144px] min-h-[40px] min-w-0 flex-1 resize-none rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3.5 py-2 text-sm leading-5 font-medium text-[#0B1F17] outline-none focus:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />

              <button
                type="submit"
                disabled={sending || (!draft.trim() && !pendingMedia)}
                aria-label={isEn ? 'Send' : 'Envoyer'}
                title={isEn ? 'Send' : 'Envoyer'}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#064E3B] text-white shadow-sm transition hover:bg-[#053F30] disabled:opacity-45"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4 translate-x-[1px]" aria-hidden>
                  <path d="M2.01 21 23 12 2.01 3 2 10l15 2-15 2z" />
                </svg>
              </button>
            </form>
          </>
        )}
      </section>

      {/* Media Lightbox */}
      {lightboxMedia ? (
        <div
          onClick={() => setLightboxMedia(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxMedia.url}
            alt=""
            className="max-h-[90vh] max-w-[92vw] rounded-2xl object-contain"
          />
        </div>
      ) : null}
    </div>
  );
}
