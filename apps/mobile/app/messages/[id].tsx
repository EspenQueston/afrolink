import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { PILOT_LISTINGS_SNAPSHOT } from '../../src/data/pilot-listings';
import {
  mobileApiRequest,
  mobileUploadChatMedia,
  resolveMobileAssetUrl
} from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, radius, tactile, useAppTheme } from '../../src/theme';

interface MobileChatMessage {
  id: string;
  senderName: string;
  isMine: boolean;
  messageType: 'text' | 'media' | 'link_card' | 'system';
  text: string;
  replyTo: { id: string; senderName: string; snippet: string; recalled: boolean } | null;
  attachment: { url: string; mime: string; sizeBytes: number | null; kind: 'image' | 'video' } | null;
  linkPreview: {
    kind: 'place' | 'guide';
    slug: string;
    title: string;
    subtitle: string;
    imageUrl: string;
    href: string;
  } | null;
  reactions: Record<string, string[]>;
  deliveredAt: string;
  readAt: string | null;
  recalledAt: string | null;
  canRecall: boolean;
  createdAt: string;
}

const EMOJIS = ['👋', '🙏', '👍', '✅', '📦', '✈️', '🚢', '🏨', '🍽️', '📍', '💰', '🔥', '⭐', '❤️'] as const;
const QUICK_REACT = ['👍', '✅', '❤️'] as const;

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function MobileChatThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc, isDark } = useAppTheme();
  const isEn = locale === 'en';

  const [counterpart, setCounterpart] = useState('AfroLink');
  const [listingSlug, setListingSlug] = useState<string | null>(null);
  const [listingCtx, setListingCtx] = useState<{
    slug: string;
    title: string;
    subtitle: string;
    imageUrl: string;
  } | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [messages, setMessages] = useState<MobileChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<MobileChatMessage | null>(null);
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
  const [selectedMsg, setSelectedMsg] = useState<MobileChatMessage | null>(null);
  const [moreReactOpen, setMoreReactOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const listRef = useRef<FlatList<MobileChatMessage> | null>(null);
  const quickPlaces = useMemo(
    () => PILOT_LISTINGS_SNAPSHOT[isEn ? 'en' : 'fr'].slice(0, 10),
    [isEn]
  );

  const showNotice = (txt: string) => {
    setNotice(txt);
    setTimeout(() => setNotice((c) => (c === txt ? null : c)), 3000);
  };

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const res = await mobileApiRequest<{
        conversation?: {
          counterpartName: string;
          listingSlug: string | null;
          listingContext?: {
            slug: string;
            title: string;
            subtitle: string;
            imageUrl: string;
          } | null;
        };
        messages?: MobileChatMessage[];
      }>(`/chat/${encodeURIComponent(id)}/messages?locale=${locale}`);
      if (res.ok) {
        if (res.data.conversation) {
          setCounterpart(res.data.conversation.counterpartName);
          setListingSlug(res.data.conversation.listingSlug);
          if ('listingContext' in res.data.conversation) {
            setListingCtx(res.data.conversation.listingContext ?? null);
          }
        }
        setMessages(res.data.messages ?? []);
        void mobileApiRequest(`/chat/${encodeURIComponent(id)}/read`, {
          method: 'POST',
          idempotencyPrefix: 'mob-chat-read'
        });
      }
    } finally {
      setLoading(false);
    }
  }, [id, locale]);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 3500);
    return () => clearInterval(t);
  }, [load]);

  const pickMedia = async (fromCamera: boolean) => {
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showNotice(isEn ? 'Camera / gallery permission required.' : 'Autorisez la caméra / galerie.');
      return;
    }
    const res = fromCamera
      ? await ImagePicker.launchCameraAsync({
          mediaTypes: ['images', 'videos'],
          quality: 0.7,
          videoMaxDuration: 30
        })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images', 'videos'],
          quality: 0.7,
          videoMaxDuration: 30
        });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];
    setUploading(true);
    try {
      const uploaded = await mobileUploadChatMedia({
        uri: asset.uri,
        mimeType: asset.mimeType ?? (asset.type === 'video' ? 'video/mp4' : 'image/jpeg'),
        fileName: asset.fileName ?? undefined
      });
      if (!uploaded.ok || !uploaded.url || !uploaded.mime || !uploaded.kind) {
        showNotice(uploaded.message ?? (isEn ? 'Upload failed.' : 'Échec de l’envoi média.'));
        return;
      }
      setPendingMedia({
        url: uploaded.url,
        mime: uploaded.mime,
        sizeBytes: uploaded.sizeBytes ?? 0,
        kind: uploaded.kind
      });
    } finally {
      setUploading(false);
    }
  };

  const sendMessage = async () => {
    if (!id || sending) return;
    const text = draft.trim();
    if (!text && !pendingMedia) return;
    setSending(true);
    setEmojiOpen(false);
    setAttachMenuOpen(false);
    setPlacePickerOpen(false);
    try {
      const res = await mobileApiRequest<{ message?: MobileChatMessage }>(
        `/chat/${encodeURIComponent(id)}/messages`,
        {
          method: 'POST',
          idempotencyPrefix: 'mob-chat-send',
          body: {
            text,
            replyToMessageId: replyTo?.id ?? null,
            attachmentUrl: pendingMedia?.url ?? null,
            attachmentMime: pendingMedia?.mime ?? null,
            attachmentSizeBytes: pendingMedia?.sizeBytes ?? null,
            locale
          }
        }
      );
      if (res.ok && res.data.message) {
        setMessages((prev) => [...prev, res.data.message!]);
        setDraft('');
        setReplyTo(null);
        setPendingMedia(null);
        setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
      }
    } finally {
      setSending(false);
    }
  };

  const recallMessage = async (msgId: string) => {
    if (!id) return;
    setSelectedMsg(null);
    const res = await mobileApiRequest<{ recalledAt?: string }>(
      `/chat/${encodeURIComponent(id)}/messages/${encodeURIComponent(msgId)}/recall`,
      { method: 'POST', idempotencyPrefix: 'mob-chat-recall', body: {} }
    );
    if (!res.ok) {
      showNotice(isEn ? 'Recall expired (5 min max).' : 'Délai de rappel dépassé (5 min max).');
      return;
    }
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? { ...m, text: '', attachment: null, linkPreview: null, recalledAt: new Date().toISOString(), canRecall: false }
          : m
      )
    );
  };

  const reactMessage = async (msgId: string, emoji: string) => {
    if (!id) return;
    setSelectedMsg(null);
    const res = await mobileApiRequest<{ reactions?: Record<string, string[]> }>(
      `/chat/${encodeURIComponent(id)}/messages/${encodeURIComponent(msgId)}/react`,
      { method: 'POST', idempotencyPrefix: 'mob-chat-react', body: { emoji } }
    );
    if (res.ok && res.data.reactions) {
      setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, reactions: res.data.reactions! } : m)));
    }
  };

  const reportConversation = async () => {
    if (!id) return;
    const res = await mobileApiRequest(`/chat/${encodeURIComponent(id)}/report`, {
      method: 'POST',
      idempotencyPrefix: 'mob-chat-report',
      body: { reason: 'Suspicious or abusive conversation reported from mobile.' }
    });
    if (res.ok) {
      showNotice(isEn ? 'Reported to AfroLink moderation.' : 'Signalé à la modération AfroLink.');
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: tc.sand }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Top Bar */}
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 8, backgroundColor: tc.white, borderBottomColor: tc.line }
        ]}
      >
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color={tc.ink} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: tc.ink }]} numberOfLines={1}>
            {counterpart}
          </Text>
          <Text style={styles.headerSub}>
            🔒 {isEn ? 'Encrypted conversation' : 'Conversation chiffrée'}
          </Text>
        </View>
        {listingSlug ? (
          <Pressable
            onPress={() => router.push(`/listings/${listingSlug}`)}
            style={[styles.pillAction, { borderColor: tc.line }]}
          >
            <Text style={[styles.pillActionText, { color: colors.emerald }]}>
              {isEn ? 'Listing ↗' : 'Fiche ↗'}
            </Text>
          </Pressable>
        ) : null}
        <Pressable
          onPress={() => {
            if (Platform.OS === 'web') {
              void reportConversation();
            } else {
              Alert.alert(
                isEn ? 'Report conversation' : 'Signaler la conversation',
                isEn ? 'Send this thread to AfroLink moderation?' : 'Signaler cette discussion à la modération ?',
                [
                  { text: isEn ? 'Cancel' : 'Annuler', style: 'cancel' },
                  { text: isEn ? 'Report' : 'Signaler', style: 'destructive', onPress: () => void reportConversation() }
                ]
              );
            }
          }}
          hitSlop={10}
          style={styles.iconBtn}
        >
          <Ionicons name="flag-outline" size={18} color={tc.textMuted} />
        </Pressable>
      </View>

      {notice ? (
        <View style={styles.noticeBar}>
          <Text style={styles.noticeText}>{notice}</Text>
        </View>
      ) : null}

      {/* Taobao / Pinduoduo-style Pinned Listing Context Banner */}
      {listingCtx && !bannerDismissed ? (
        <View style={[styles.pinnedBanner, { backgroundColor: tc.white, borderBottomColor: tc.line }]}>
          <Image source={{ uri: listingCtx.imageUrl }} style={styles.pinnedThumb} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.pinnedTitle, { color: tc.ink }]} numberOfLines={1}>
              {listingCtx.title}
            </Text>
            <Text style={[styles.pinnedSub, { color: tc.textMuted }]} numberOfLines={1}>
              {listingCtx.subtitle}
            </Text>
          </View>
          <Pressable
            onPress={() => router.push(`/listings/${listingCtx.slug}`)}
            style={styles.pinnedBtn}
          >
            <Text style={styles.pinnedBtnTxt}>{isEn ? 'View ↗' : 'Voir ↗'}</Text>
          </Pressable>
          <Pressable onPress={() => setBannerDismissed(true)} hitSlop={8}>
            <Ionicons name="close" size={16} color={tc.textMuted} />
          </Pressable>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.emerald} />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 12, gap: 10 }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          renderItem={({ item: m }) => {
            if (m.messageType === 'system') {
              return (
                <View style={styles.systemWrap}>
                  <Text style={[styles.systemPill, { backgroundColor: tc.white, color: tc.textMuted, borderColor: tc.line }]}>
                    {m.text}
                  </Text>
                </View>
              );
            }

            const mediaUrl = m.attachment ? resolveMobileAssetUrl(m.attachment.url) : null;
            const reactions = Object.entries(m.reactions ?? {}).filter(([, u]) => u.length > 0);

            return (
              <View style={[styles.msgWrap, m.isMine ? styles.msgMine : styles.msgTheirs]}>
                <Pressable
                  onLongPress={() => !m.recalledAt && setSelectedMsg(m)}
                  onPress={() => !m.recalledAt && setSelectedMsg(m)}
                  style={[
                    styles.bubble,
                    m.recalledAt
                      ? { backgroundColor: tc.white, borderColor: tc.line, borderWidth: 1 }
                      : m.isMine
                        ? { backgroundColor: colors.emerald }
                        : {
                            backgroundColor: isDark ? 'rgba(245, 158, 11, 0.2)' : '#FEF3C7',
                            borderColor: 'rgba(245, 158, 11, 0.45)',
                            borderWidth: 1
                          }
                  ]}
                >
                  {m.replyTo ? (
                    <View
                      style={[
                        styles.quoteBox,
                        {
                          borderLeftColor: m.isMine ? colors.gold : colors.emerald,
                          backgroundColor: m.isMine ? 'rgba(255,255,255,0.12)' : tc.sand
                        }
                      ]}
                    >
                      <Text style={[styles.quoteAuthor, { color: m.isMine ? colors.gold : colors.emerald }]}>
                        {m.replyTo.senderName}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[styles.quoteText, { color: m.isMine ? '#FFFFFF' : tc.textSecondary }]}
                      >
                        {m.replyTo.snippet}
                      </Text>
                    </View>
                  ) : null}

                  {mediaUrl && m.attachment ? (
                    m.attachment.kind === 'image' ? (
                      <Image source={{ uri: mediaUrl }} style={styles.mediaImg} resizeMode="cover" />
                    ) : (
                      <Pressable
                        onPress={() => void Linking.openURL(mediaUrl)}
                        style={styles.videoBox}
                      >
                        <Ionicons name="play-circle" size={34} color={colors.gold} />
                        <Text style={styles.videoLabel}>{isEn ? 'Play video ↗' : 'Lire la vidéo ↗'}</Text>
                      </Pressable>
                    )
                  ) : null}

                  {m.recalledAt ? (
                    <Text style={[styles.recalledText, { color: tc.textMuted }]}>
                      {isEn ? 'Message recalled' : 'Message retiré'}
                    </Text>
                  ) : m.text ? (
                    <Text
                      style={[
                        styles.msgText,
                        { color: m.isMine ? '#FFFFFF' : isDark ? '#FEF3C7' : '#0B1F17' }
                      ]}
                    >
                      {m.text}
                    </Text>
                  ) : null}

                  {m.linkPreview ? (
                    <Pressable
                      onPress={() =>
                        router.push(
                          m.linkPreview!.kind === 'place'
                            ? `/listings/${m.linkPreview!.slug}`
                            : `/guides/${m.linkPreview!.slug}`
                        )
                      }
                      style={[
                        styles.pinCard,
                        {
                          backgroundColor: m.isMine ? 'rgba(255,255,255,0.12)' : tc.sand,
                          borderColor: m.isMine ? 'rgba(255,255,255,0.22)' : tc.line
                        }
                      ]}
                    >
                      <Image source={{ uri: m.linkPreview.imageUrl }} style={styles.pinImg} resizeMode="cover" />
                      <View style={styles.pinBody}>
                        <Text
                          numberOfLines={1}
                          style={[styles.linkTitle, { color: m.isMine ? '#FFFFFF' : tc.ink }]}
                        >
                          {m.linkPreview.title}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={[styles.linkSub, { color: m.isMine ? 'rgba(255,255,255,0.82)' : tc.textMuted }]}
                        >
                          {m.linkPreview.subtitle}
                        </Text>
                        <Text style={[styles.pinCta, { color: m.isMine ? colors.gold : colors.emerald }]}>
                          {isEn ? 'Open listing ↗' : 'Voir la fiche ↗'}
                        </Text>
                      </View>
                    </Pressable>
                  ) : null}

                  <View style={styles.metaRow}>
                    <Text style={[styles.timeTxt, { color: m.isMine ? 'rgba(255,255,255,0.75)' : tc.textMuted }]}>
                      {formatTime(m.createdAt)}
                    </Text>
                    {m.isMine && !m.recalledAt ? (
                      <Text style={[styles.checkTxt, { color: m.readAt ? colors.gold : 'rgba(255,255,255,0.7)' }]}>
                        {m.readAt ? '✓✓' : '✓'}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>

                {reactions.length > 0 ? (
                  <View style={styles.reactRow}>
                    {reactions.map(([em, users]) => (
                      <Pressable
                        key={em}
                        onPress={() => void reactMessage(m.id, em)}
                        style={[styles.reactPill, { backgroundColor: tc.white, borderColor: tc.line }]}
                      >
                        <Text style={{ fontSize: 11 }}>{em} {users.length}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          }}
        />
      )}

      {/* Quote Preview Bar */}
      {replyTo ? (
        <View style={[styles.barStrip, { backgroundColor: tc.white, borderTopColor: tc.line }]}>
          <View style={[styles.barQuote, { borderLeftColor: colors.emerald }]}>
            <Text style={{ fontSize: 10.5, fontWeight: '800', color: colors.emerald }}>
              {isEn ? 'Quoting' : 'Citation'} · {replyTo.senderName}
            </Text>
            <Text numberOfLines={1} style={{ fontSize: 11.5, color: tc.textSecondary }}>
              {replyTo.text || '📎 Média'}
            </Text>
          </View>
          <Pressable onPress={() => setReplyTo(null)} hitSlop={10}>
            <Ionicons name="close" size={18} color={tc.textMuted} />
          </Pressable>
        </View>
      ) : null}

      {/* Pending Media Preview */}
      {pendingMedia ? (
        <View style={[styles.barStrip, { backgroundColor: tc.white, borderTopColor: tc.line }]}>
          <Text style={{ fontSize: 12, fontWeight: '800', color: tc.ink }}>
            {pendingMedia.kind === 'video' ? '🎬 Vidéo prête' : '📷 Photo prête'}
          </Text>
          <Pressable onPress={() => setPendingMedia(null)}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: colors.alert }}>
              {isEn ? 'Remove' : 'Retirer'}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* Emoji Grid — wraps automatically onto multiple rows */}
      {emojiOpen ? (
        <View style={[styles.emojiGrid, { backgroundColor: tc.white, borderTopColor: tc.line }]}>
          {EMOJIS.map((em) => (
            <Pressable
              key={em}
              onPress={() => setDraft((d) => `${d}${em}`)}
              style={({ pressed }) => [styles.emojiBtn, pressed && { opacity: 0.65 }]}
            >
              <Text style={{ fontSize: 22 }}>{em}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {/* Internal AfroLink Place Link Picker — wraps automatically in 2-column grid */}
      {placePickerOpen ? (
        <ScrollView
          style={{ maxHeight: 175, backgroundColor: tc.white, borderTopWidth: 1, borderTopColor: tc.line }}
          contentContainerStyle={styles.placeGrid}
        >
          {quickPlaces.map((p) => (
            <Pressable
              key={p.slug}
              onPress={() => {
                setPlacePickerOpen(false);
                if (!id) return;
                void mobileApiRequest<{ message?: MobileChatMessage }>(
                  `/chat/${encodeURIComponent(id)}/messages`,
                  {
                    method: 'POST',
                    idempotencyPrefix: 'mob-chat-card',
                    body: { text: `/${locale}/places/${p.slug}`, locale }
                  }
                ).then((res) => {
                  if (res.ok && res.data.message) {
                    setMessages((prev) => [...prev, res.data.message!]);
                  }
                });
              }}
              style={({ pressed }) => [
                styles.placeTile,
                { backgroundColor: tc.sand, borderColor: tc.line },
                pressed && tactile.cardPressed
              ]}
            >
              <Ionicons name="location-outline" size={14} color={colors.emerald} />
              <Text numberOfLines={1} style={[styles.placeTileTxt, { color: tc.ink }]}>
                {p.commonName ?? p.title}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {/* "+" Attachment Tray */}
      {attachMenuOpen ? (
        <View style={[styles.attachTray, { backgroundColor: tc.white, borderTopColor: tc.line }]}>
          <Pressable
            disabled={uploading}
            onPress={() => {
              setAttachMenuOpen(false);
              void pickMedia(false);
            }}
            style={[styles.attachItem, { backgroundColor: tc.sand, borderColor: tc.line }]}
          >
            <Ionicons name="images-outline" size={20} color={colors.emerald} />
            <Text style={[styles.attachLabel, { color: tc.ink }]}>
              {isEn ? 'Photo / Video' : 'Photo / Vidéo'}
            </Text>
          </Pressable>
          <Pressable
            disabled={uploading}
            onPress={() => {
              setAttachMenuOpen(false);
              void pickMedia(true);
            }}
            style={[styles.attachItem, { backgroundColor: tc.sand, borderColor: tc.line }]}
          >
            <Ionicons name="camera-outline" size={20} color={colors.emerald} />
            <Text style={[styles.attachLabel, { color: tc.ink }]}>
              {isEn ? 'Camera' : 'Caméra'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setAttachMenuOpen(false);
              setPlacePickerOpen(true);
            }}
            style={[styles.attachItem, { backgroundColor: tc.sand, borderColor: tc.line }]}
          >
            <Ionicons name="link-outline" size={20} color={colors.emerald} />
            <Text style={[styles.attachLabel, { color: tc.ink }]}>
              {isEn ? 'Share link' : 'Lien AfroLink'}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* Composer (WhatsApp-clean: Emoji + "+" + spacious input + Send icon) */}
      <View
        style={[
          styles.composer,
          { backgroundColor: tc.white, borderTopColor: tc.line, paddingBottom: Math.max(10, insets.bottom) }
        ]}
      >
        <Pressable
          onPress={() => {
            setEmojiOpen((v) => !v);
            setAttachMenuOpen(false);
            setPlacePickerOpen(false);
          }}
          style={styles.toolBtn}
        >
          <Ionicons name="happy-outline" size={22} color={colors.emerald} />
        </Pressable>
        <Pressable
          disabled={uploading}
          onPress={() => {
            setAttachMenuOpen((v) => !v);
            setEmojiOpen(false);
            setPlacePickerOpen(false);
          }}
          style={[
            styles.plusBtn,
            attachMenuOpen
              ? { backgroundColor: colors.emerald, borderColor: colors.emerald }
              : { borderColor: tc.line }
          ]}
        >
          <Ionicons name="add" size={20} color={attachMenuOpen ? '#FFFFFF' : colors.emerald} />
        </Pressable>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          multiline
          scrollEnabled
          textAlignVertical="top"
          blurOnSubmit={false}
          placeholder={isEn ? 'Message…' : 'Écrire un message…'}
          placeholderTextColor={tc.placeholder}
          style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
        />
        <Pressable
          disabled={sending || (!draft.trim() && !pendingMedia)}
          onPress={() => void sendMessage()}
          style={({ pressed }) => [
            styles.sendBtn,
            (!draft.trim() && !pendingMedia) && { opacity: 0.45 },
            pressed && tactile.buttonPressed
          ]}
        >
          <Ionicons name="send" size={15} color="#FFFFFF" />
        </Pressable>
      </View>

      {/* Message Action Sheet (3 Reactions + "+" · Quote · Recall <= 5m) */}
      <Modal
        visible={Boolean(selectedMsg)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setSelectedMsg(null);
          setMoreReactOpen(false);
        }}
      >
        <Pressable
          style={styles.sheetBackdrop}
          onPress={() => {
            setSelectedMsg(null);
            setMoreReactOpen(false);
          }}
        >
          {selectedMsg ? (
            <View style={[styles.actionSheet, { backgroundColor: tc.white, paddingBottom: insets.bottom + 14 }]}>
              <View style={styles.quickReactBar}>
                {QUICK_REACT.map((em) => (
                  <Pressable key={em} onPress={() => void reactMessage(selectedMsg.id, em)} style={styles.quickReactBtn}>
                    <Text style={{ fontSize: 22 }}>{em}</Text>
                  </Pressable>
                ))}
                <Pressable
                  onPress={() => setMoreReactOpen((v) => !v)}
                  style={[styles.moreReactBtn, { borderColor: tc.line }]}
                >
                  <Ionicons name="add" size={20} color={colors.emerald} />
                </Pressable>
              </View>
              {moreReactOpen ? (
                <View style={styles.moreReactGrid}>
                  {EMOJIS.map((em) => (
                    <Pressable key={em} onPress={() => void reactMessage(selectedMsg.id, em)} style={styles.emojiBtn}>
                      <Text style={{ fontSize: 21 }}>{em}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
              <Pressable
                onPress={() => {
                  setReplyTo(selectedMsg);
                  setSelectedMsg(null);
                }}
                style={[styles.sheetAction, { borderColor: tc.line }]}
              >
                <Ionicons name="return-up-back-outline" size={18} color={colors.emerald} />
                <Text style={[styles.sheetActionTxt, { color: tc.ink }]}>
                  {isEn ? 'Quote / Reply' : 'Citer / Répondre'}
                </Text>
              </Pressable>
              {selectedMsg.canRecall ? (
                <Pressable
                  onPress={() => void recallMessage(selectedMsg.id)}
                  style={[styles.sheetAction, { borderColor: tc.line }]}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.alert} />
                  <Text style={[styles.sheetActionTxt, { color: colors.alert }]}>
                    {isEn ? 'Recall message (5 min max)' : 'Rappeler le message (5 min max)'}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingBottom: 10,
    borderBottomWidth: 1
  },
  iconBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 15, fontWeight: '900' },
  headerSub: { fontSize: 10, fontWeight: '800', color: colors.emerald },
  pillAction: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
  pillActionText: { fontSize: 11, fontWeight: '800' },
  noticeBar: { backgroundColor: colors.ink, paddingVertical: 6, paddingHorizontal: 12 },
  noticeText: { color: colors.gold, fontSize: 11.5, fontWeight: '800', textAlign: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  systemWrap: { alignItems: 'center', marginVertical: 4 },
  systemPill: { fontSize: 10.5, fontWeight: '700', paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, overflow: 'hidden' },
  msgWrap: { maxWidth: '84%' },
  msgMine: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  msgTheirs: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  bubble: { borderRadius: 18, paddingHorizontal: 12, paddingVertical: 9, gap: 6 },
  quoteBox: { borderLeftWidth: 3, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 },
  quoteAuthor: { fontSize: 10.5, fontWeight: '800' },
  quoteText: { fontSize: 11.5 },
  mediaImg: { width: 210, height: 150, borderRadius: 12 },
  videoBox: { width: 200, height: 110, borderRadius: 12, backgroundColor: '#0B1F17', alignItems: 'center', justifyContent: 'center', gap: 4 },
  videoLabel: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  msgText: { fontSize: 13.5, lineHeight: 19 },
  recalledText: { fontSize: 12, fontStyle: 'italic' },
  linkCard: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, borderWidth: 1, padding: 7 },
  linkThumb: { width: 42, height: 42, borderRadius: 8 },
  pinCard: { width: 224, borderRadius: 14, borderWidth: 1, overflow: 'hidden', marginTop: 2 },
  pinImg: { width: '100%', height: 124 },
  pinBody: { padding: 9, gap: 2 },
  pinCta: { fontSize: 10.5, fontWeight: '900', marginTop: 3 },
  pinnedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1
  },
  pinnedThumb: { width: 40, height: 40, borderRadius: 10 },
  pinnedTitle: { fontSize: 12.5, fontWeight: '900' },
  pinnedSub: { fontSize: 10.5, fontWeight: '600' },
  pinnedBtn: { backgroundColor: colors.emerald, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
  pinnedBtnTxt: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' },
  placeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    padding: 10,
    rowGap: 8
  },
  placeTile: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8
  },
  placeTileTxt: { flex: 1, fontSize: 11.5, fontWeight: '800' },
  linkTitle: { fontSize: 12, fontWeight: '900' },
  linkSub: { fontSize: 10, fontWeight: '600' },
  metaRow: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 4 },
  timeTxt: { fontSize: 10, fontWeight: '600' },
  checkTxt: { fontSize: 11, fontWeight: '900' },
  reactRow: { flexDirection: 'row', gap: 4, marginTop: 3 },
  reactPill: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 2 },
  barStrip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: 1 },
  barQuote: { flex: 1, borderLeftWidth: 3, paddingLeft: 8 },
  emojiBar: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 8, borderTopWidth: 1 },
  emojiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderTopWidth: 1
  },
  moreReactGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingVertical: 4
  },
  emojiBtn: { width: '12.5%', alignItems: 'center', justifyContent: 'center', paddingVertical: 6 },
  linkChip: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 6 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 7, paddingHorizontal: 10, paddingTop: 8, borderTopWidth: 1 },
  toolBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  plusBtn: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  attachTray: { flexDirection: 'row', gap: 8, padding: 10, borderTopWidth: 1 },
  attachItem: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 10, borderRadius: 12, borderWidth: 1 },
  attachLabel: { fontSize: 11, fontWeight: '800' },
  moreReactBtn: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, maxHeight: 136, minHeight: 40, borderRadius: 18, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 9, fontSize: 14, lineHeight: 20 },
  sendBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.emerald, alignItems: 'center', justifyContent: 'center' },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(11,31,23,0.5)', justifyContent: 'flex-end' },
  actionSheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, gap: 10 },
  quickReactBar: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 4 },
  quickReactBtn: { padding: 8 },
  sheetAction: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderTopWidth: 1 },
  sheetActionTxt: { fontSize: 14, fontWeight: '800' }
});
