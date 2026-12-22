import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { formatCityLabel } from '@afrolink/config/guangdong';
import { PILOT_LISTINGS_SNAPSHOT } from '../../src/data/pilot-listings';
import { mobileApiRequest, resolveMobileAssetUrl } from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, radius, tactile, useAppTheme } from '../../src/theme';

interface ConversationItem {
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

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function MobileMessagesListScreen() {
  const { with: withSlug } = useLocalSearchParams<{ with?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const email = useMobileUiStore((s) => s.userEmail);
  const sessionChecked = useMobileUiStore((s) => s.sessionChecked);
  const { colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const [items, setItems] = useState<ConversationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const openedWith = useRef(false);

  const quickPlaces = useMemo(
    () => PILOT_LISTINGS_SNAPSHOT[isEn ? 'en' : 'fr'].slice(0, 18),
    [isEn]
  );

  const load = useCallback(async () => {
    try {
      const res = await mobileApiRequest<{ items?: ConversationItem[] }>(
        `/chat/conversations?locale=${locale}`
      );
      if (res.ok && Array.isArray(res.data.items)) {
        setItems(res.data.items);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [locale]);

  const startConversation = useCallback(
    async (listingSlug: string) => {
      const res = await mobileApiRequest<{ conversation?: { id: string } }>('/chat/conversations', {
        method: 'POST',
        idempotencyPrefix: 'mob-chat-open',
        body: { listingSlug }
      });
      if (res.ok && res.data.conversation?.id) {
        setPickerOpen(false);
        router.push(`/messages/${res.data.conversation.id}`);
      }
    },
    [router]
  );

  useFocusEffect(
    useCallback(() => {
      if (email) void load();
    }, [email, load])
  );

  useEffect(() => {
    if (email && withSlug && !openedWith.current) {
      openedWith.current = true;
      void startConversation(withSlug);
    }
  }, [email, withSlug, startConversation]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (c) =>
        c.counterpartName.toLowerCase().includes(q) ||
        c.lastMessagePreview.toLowerCase().includes(q)
    );
  }, [items, search]);

  if (sessionChecked && !email) {
    return <Redirect href="/(auth)/sign-in" />;
  }

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 8, backgroundColor: tc.white, borderBottomColor: tc.line }
        ]}
      >
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color={tc.ink} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: tc.ink }]}>
            {isEn ? 'Messages' : 'Messagerie'}
          </Text>
          <View style={styles.aesPill}>
            <Text style={styles.aesPillText}>AES-256</Text>
          </View>
        </View>
        <Pressable
          onPress={() => setPickerOpen(true)}
          style={({ pressed }) => [styles.newBtn, pressed && tactile.buttonPressed]}
        >
          <Ionicons name="add" size={18} color="#FFFFFF" />
        </Pressable>
      </View>

      <View style={{ paddingHorizontal: 12, paddingTop: 10, paddingBottom: 6 }}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={isEn ? 'Search conversations…' : 'Rechercher une discussion…'}
          placeholderTextColor={tc.placeholder}
          style={[styles.searchInput, { backgroundColor: tc.white, borderColor: tc.line, color: tc.ink }]}
        />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.emerald} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 12, paddingBottom: insets.bottom + 24, gap: 8 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void load();
              }}
              tintColor={colors.emerald}
            />
          }
          ListEmptyComponent={
            <View style={[styles.emptyCard, { backgroundColor: tc.white, borderColor: tc.line }]}>
              <Ionicons name="lock-closed-outline" size={28} color={colors.emerald} />
              <Text style={[styles.emptyTitle, { color: tc.ink }]}>
                {isEn ? 'No encrypted conversations yet' : 'Aucune discussion chiffrée'}
              </Text>
              <Pressable
                onPress={() => setPickerOpen(true)}
                style={({ pressed }) => [styles.emptyCta, pressed && tactile.buttonPressed]}
              >
                <Text style={styles.emptyCtaText}>
                  {isEn ? '+ Contact a partner' : '+ Contacter un partenaire'}
                </Text>
              </Pressable>
            </View>
          }
          renderItem={({ item }) => {
            const avatar = resolveMobileAssetUrl(item.avatarUrl);
            return (
              <Pressable
                onPress={() => router.push(`/messages/${item.id}`)}
                style={({ pressed }) => [
                  styles.row,
                  { backgroundColor: tc.white, borderColor: tc.line },
                  pressed && tactile.cardPressed
                ]}
              >
                {avatar ? (
                  <Image source={{ uri: avatar }} style={styles.avatar} />
                ) : (
                  <View style={styles.avatarFallback}>
                    <Text style={styles.avatarInitials}>
                      {item.counterpartName.slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <View style={styles.rowTop}>
                    <Text style={[styles.name, { color: tc.ink }]} numberOfLines={1}>
                      {item.counterpartName}
                    </Text>
                    <Text style={[styles.time, { color: tc.textMuted }]}>
                      {formatTime(item.lastMessageAt)}
                    </Text>
                  </View>
                  <View style={styles.rowBottom}>
                    <Text style={[styles.preview, { color: tc.textSecondary }]} numberOfLines={1}>
                      {item.lastMessagePreview}
                    </Text>
                    {item.unreadCount > 0 ? (
                      <View style={styles.unreadBadge}>
                        <Text style={styles.unreadText}>{item.unreadCount}</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            );
          }}
        />
      )}

      {/* Partner Picker Modal */}
      <Modal visible={pickerOpen} animationType="slide" transparent onRequestClose={() => setPickerOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: tc.white, paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.modalHead}>
              <Text style={[styles.modalTitle, { color: tc.ink }]}>
                {isEn ? 'Start encrypted chat' : 'Nouvelle discussion'}
              </Text>
              <Pressable onPress={() => setPickerOpen(false)} hitSlop={10}>
                <Ionicons name="close" size={22} color={tc.ink} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={{ gap: 8 }}>
              {quickPlaces.map((p) => (
                <Pressable
                  key={p.slug}
                  onPress={() => void startConversation(p.slug)}
                  style={({ pressed }) => [
                    styles.pickItem,
                    { backgroundColor: tc.sand, borderColor: tc.line },
                    pressed && tactile.cardPressed
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.pickTitle, { color: tc.ink }]} numberOfLines={1}>
                      {p.commonName ?? p.title}
                    </Text>
                    <Text style={[styles.pickSub, { color: tc.textMuted }]}>
                      {formatCityLabel(p.cityCode)} · {p.categoryKey}
                    </Text>
                  </View>
                  <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.emerald} />
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderBottomWidth: 1
  },
  iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerCenter: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerTitle: { fontSize: 16, fontWeight: '900' },
  aesPill: {
    backgroundColor: colors.emerald,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill
  },
  aesPillText: { color: colors.gold, fontSize: 9.5, fontWeight: '900' },
  newBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.emerald,
    alignItems: 'center',
    justifyContent: 'center'
  },
  searchInput: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 10,
    marginTop: 24
  },
  emptyTitle: { fontSize: 14, fontWeight: '800' },
  emptyCta: {
    backgroundColor: colors.emerald,
    borderRadius: radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 10
  },
  emptyCtaText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 12
  },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  avatarFallback: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.emerald,
    alignItems: 'center',
    justifyContent: 'center'
  },
  avatarInitials: { color: colors.gold, fontSize: 14, fontWeight: '900' },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  name: { fontSize: 14, fontWeight: '900', flex: 1 },
  time: { fontSize: 11, fontWeight: '600' },
  rowBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 3 },
  preview: { fontSize: 12.5, flex: 1 },
  unreadBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.gold,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center'
  },
  unreadText: { color: colors.ink, fontSize: 10, fontWeight: '900' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(11,31,23,0.55)', justifyContent: 'flex-end' },
  modalSheet: { maxHeight: '72%', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16, gap: 12 },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { fontSize: 15, fontWeight: '900' },
  pickItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1
  },
  pickTitle: { fontSize: 13, fontWeight: '800' },
  pickSub: { fontSize: 11, fontWeight: '600', marginTop: 2 }
});
