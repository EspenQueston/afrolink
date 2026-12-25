import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View
} from 'react-native';
import * as Notifications from 'expo-notifications';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLiveForegroundSync } from '../src/hooks/use-live-sync';
import { mobileApiRequest } from '../src/services/api';
import { useMobileUiStore } from '../src/store/ui-store';
import { colors, useAppTheme } from '../src/theme';

interface NotificationItem {
  id: string;
  notificationType: string;
  readAt: string | null;
  createdAt: string;
  payload: Record<string, unknown>;
}

function formatNotifTitle(
  type: string,
  isEn: boolean,
  payload?: Record<string, unknown>
): string {
  switch (type) {
    case 'request_matched':
      return isEn ? 'Request matched with partners' : 'Demande transmise aux partenaires';
    case 'request_accepted':
    case 'assignment_accepted':
      return isEn ? 'Partner accepted your request' : 'Demande prise en charge';
    case 'request_expired':
      return isEn ? 'Request expired' : 'Demande expirée';
    case 'request_status_updated':
    case 'assignment_status_updated':
      return isEn ? 'Request status updated' : 'Statut de demande mis à jour';
    case 'booking_received':
      return isEn ? 'Booking request received' : 'Réservation bien reçue';
    case 'booking_status_updated':
      return isEn ? 'Booking status updated' : 'Réservation mise à jour';
    case 'partner_booking_received':
      return isEn ? 'New client booking' : 'Nouvelle réservation client';
    case 'partner_lead_assigned':
      return isEn ? 'New B2B lead assigned' : 'Nouveau devis B2B reçu';
    case 'partner_lead_expiring_topup':
      return isEn
        ? 'Lead expires in 30m · Top-Up $3 to unlock →'
        : 'Demande expire dans 30 min · Rechargez $3 →';
    case 'partner_new_review':
      return isEn ? 'New client review on your listing' : 'Nouvel avis sur votre fiche';
    case 'kyb_decided':
    case 'partner_kyb_decided': {
      const outcome = String(payload?.decisionOutcome ?? payload?.status ?? '');
      if (outcome === 'more_info_required') {
        return isEn ? 'KYB: Additional info required' : 'KYB : Complément requis';
      }
      if (outcome === 'approved') {
        return isEn
          ? 'KYB approved ✓ · Open Partner Studio →'
          : 'KYB approuvé ✓ · Ouvrir mon Espace Partenaire →';
      }
      return isEn ? 'KYB verification decision' : 'Décision vérification KYB';
    }
    case 'partner_campaign_budget_low':
      return isEn ? 'Sponsored campaign budget alert' : 'Budget campagne presque épuisé';
    case 'partner_subscription_expiring':
      return isEn ? 'Partner plan expiring soon · Renew →' : 'Abonnement bientôt expiré · Renouveler →';
    case 'partner_credits_low':
      return isEn
        ? 'Low balance (≤1 credit) · Top-Up $5 →'
        : 'Solde bas (≤1 crédit) · Rechargez $5 →';
    case 'security_new_device':
      return isEn ? 'New device sign-in detected' : 'Nouvelle connexion détectée';
    case 'security_sessions_revoked':
      return isEn ? 'Account sessions revoked' : 'Sessions de compte révoquées';
    case 'chat_message':
      return isEn ? 'New encrypted message' : 'Nouveau message chiffré';
    case 'platform_update':
      return isEn ? 'Platform update' : 'Nouveauté AfroLink';
    case 'partner_plan_activated':
      return isEn ? 'Partner plan activated' : 'Plan Partenaire activé';
    case 'partner_plan_payment_submitted':
      return isEn ? 'New B2B payment proof' : 'Nouvelle preuve de paiement B2B';
    case 'review_partner_replied':
      return isEn ? 'Partner replied to your review' : 'Réponse du partenaire à votre avis';
    default:
      return type.replace(/_/g, ' ');
  }
}

function resolveMobileNotifRoute(n: NotificationItem): string {
  const slug = typeof n.payload?.listingSlug === 'string' ? n.payload.listingSlug : '';
  switch (n.notificationType) {
    case 'chat_message':
      return '/messages';
    case 'security_new_device':
    case 'security_sessions_revoked':
      return '/account/security';
    case 'booking_received':
    case 'booking_status_updated':
    case 'review_partner_replied':
      return slug ? `/listings/${slug}` : '/(tabs)/requests';
    case 'partner_lead_assigned':
    case 'partner_lead_expiring_topup':
      return '/partner/dashboard';
    case 'kyb_decided':
    case 'partner_kyb_decided': {
      const outcome = String(n.payload?.decisionOutcome ?? n.payload?.status ?? '');
      return outcome === 'approved' ? '/partner/dashboard' : '/account/kyb';
    }
    case 'partner_booking_received':
    case 'partner_new_review':
    case 'partner_campaign_budget_low':
    case 'partner_subscription_expiring':
    case 'partner_credits_low':
    case 'partner_plan_activated':
      return '/partner/dashboard';
    default:
      return '/(tabs)/requests';
  }
}

export default function MobileNotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [promoEnabled, setPromoEnabled] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [nRes, pRes] = await Promise.all([
        mobileApiRequest<{ items?: NotificationItem[]; unreadCount?: number }>('/notifications'),
        mobileApiRequest<{ promotionalEnabled?: boolean }>('/notifications/preferences')
      ]);
      if (nRes.ok) {
        setItems(nRes.data.items ?? []);
        setUnreadCount(nRes.data.unreadCount ?? 0);
      }
      if (pRes.ok) {
        setPromoEnabled(Boolean(pRes.data.promotionalEnabled));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  useLiveForegroundSync(load);

  // Auto-register Expo Push Token when permitted (non-blocking, safe on China non-GMS devices)
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    void (async () => {
      try {
        const perm = await Notifications.getPermissionsAsync();
        const status =
          perm.status === 'granted'
            ? 'granted'
            : (await Notifications.requestPermissionsAsync()).status;
        if (status !== 'granted' || !active) return;
        const tokenRes = await Notifications.getExpoPushTokenAsync();
        if (tokenRes?.data && active) {
          await mobileApiRequest('/notifications/push-token', {
            method: 'POST',
            body: {
              token: tokenRes.data,
              platform: Platform.OS === 'ios' ? 'ios' : 'android'
            }
          });
        }
      } catch {
        // Silent fallback on devices without Google Play Services (in-app sync stays active)
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const markAllRead = async () => {
    const res = await mobileApiRequest('/notifications', {
      method: 'PATCH',
      idempotencyPrefix: 'mob-notif-read',
      body: { markAll: true }
    });
    if (res.ok) {
      await load();
    }
  };

  const togglePromo = async (val: boolean) => {
    setPromoEnabled(val);
    await mobileApiRequest('/notifications/preferences', {
      method: 'PATCH',
      body: { promotionalEnabled: val }
    }).catch(() => {});
  };

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <View
        style={[
          styles.topBar,
          { paddingTop: insets.top + 8, backgroundColor: tc.white, borderBottomColor: tc.line }
        ]}
      >
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color={tc.ink} />
        </Pressable>
        <Text style={[styles.topTitle, { color: tc.ink }]}>
          Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
        </Text>
        {unreadCount > 0 ? (
          <Pressable onPress={() => void markAllRead()} hitSlop={8}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: tc.emerald }}>
              {isEn ? 'Read all' : 'Tout lire'}
            </Text>
          </Pressable>
        ) : (
          <View style={{ width: 48 }} />
        )}
      </View>

      <ScrollView
        contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 28 }]}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={tc.emerald} />
        }
      >
        {/* Separate promotional notifications opt-in (Spec §3.13) */}
        <View style={[styles.prefCard, { backgroundColor: tc.white, borderColor: tc.line }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.prefTitle, { color: tc.ink }]}>
              {isEn ? 'Promotional alerts' : 'Alertes promotionnelles'}
            </Text>
            <Text style={[styles.prefSub, { color: tc.textMuted }]}>
              {isEn
                ? 'Request updates stay enabled automatically.'
                : 'Le suivi de vos demandes reste actif automatiquement.'}
            </Text>
          </View>
          <Switch
            value={promoEnabled}
            onValueChange={(v) => void togglePromo(v)}
            trackColor={{ false: tc.line, true: colors.emerald }}
            thumbColor="#FFFFFF"
          />
        </View>

        {loading && items.length === 0 ? (
          <ActivityIndicator color={tc.emerald} style={{ marginTop: 32 }} />
        ) : items.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: tc.white, borderColor: tc.line }]}>
            <Ionicons name="notifications-off-outline" size={28} color={tc.textMuted} />
            <Text style={[styles.emptyText, { color: tc.textMuted }]}>
              {isEn
                ? 'No notifications yet. Request & booking updates appear here.'
                : 'Aucune notification pour le moment. Vos suivis de demandes apparaîtront ici.'}
            </Text>
          </View>
        ) : (
          items.map((n) => (
            <Pressable
              key={n.id}
              onPress={() => {
                if (!n.readAt) {
                  setItems((prev) =>
                    prev.map((item) => (item.id === n.id ? { ...item, readAt: new Date().toISOString() } : item))
                  );
                  setUnreadCount((c) => Math.max(0, c - 1));
                  void mobileApiRequest('/notifications', {
                    method: 'PATCH',
                    idempotencyPrefix: 'mob-notif-one',
                    body: { notificationId: n.id }
                  }).catch(() => {});
                }
                router.push(resolveMobileNotifRoute(n) as never);
              }}
              style={[
                styles.notifCard,
                {
                  backgroundColor: n.readAt ? tc.white : tc.emeraldSoft,
                  borderColor: n.readAt ? tc.line : tc.emerald
                }
              ]}
            >
              <View style={styles.rowBetween}>
                <Text style={[styles.notifTitle, { color: tc.ink }]}>
                  {formatNotifTitle(n.notificationType, isEn, n.payload)}
                </Text>
                {!n.readAt ? <View style={styles.dot} /> : null}
              </View>
              {n.payload?.referenceCode || n.payload?.listingName || n.payload?.deviceLabel ? (
                <Text style={[styles.notifRef, { color: tc.emerald }]} numberOfLines={1}>
                  {String(n.payload.listingName ?? n.payload.referenceCode ?? n.payload.deviceLabel)}
                  {n.payload?.status ? ` · ${String(n.payload.status)}` : ''}
                </Text>
              ) : null}
              <Text style={[styles.notifDate, { color: tc.textMuted }]}>
                {n.createdAt.slice(0, 16).replace('T', ' ')}
              </Text>
            </Pressable>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderBottomWidth: 1
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontSize: 16, fontWeight: '900' },
  container: { padding: 10, gap: 10 },
  prefCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12
  },
  prefTitle: { fontSize: 13, fontWeight: '800' },
  prefSub: { fontSize: 11, marginTop: 2 },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 8
  },
  emptyText: { fontSize: 12, textAlign: 'center', lineHeight: 18 },
  notifCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 4
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  notifTitle: { fontSize: 13, fontWeight: '800', flex: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.gold },
  notifRef: { fontSize: 12, fontWeight: '800' },
  notifDate: { fontSize: 10 }
});
