import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { mobileApiRequest } from './api';
import { expoSecureSessionStorage } from './secure-storage';

const PUSH_TOKEN_STORE_KEY = 'afrolink_mobile_push_token';

if (Platform.OS !== 'web') {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false
      })
    });
  } catch {
    // Prevent native notification handler setup from crashing on devices without push services.
  }
}

export interface PushRegistrationResult {
  status: 'registered' | 'denied' | 'unsupported' | 'unauthenticated' | 'error';
  token?: string;
  reason?: string;
}

/**
 * Requests push notification permissions, creates the Android channel,
 * fetches an Expo Push Token bound to the EAS projectId, and syncs it
 * to AfroLink's backend `/api/v1/notifications/device-tokens`.
 */
export async function registerForPushNotificationsAsync(): Promise<PushRegistrationResult> {
  if (Platform.OS === 'web') {
    return { status: 'unsupported', reason: 'web_platform' };
  }

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('afrolink-default', {
        name: 'AfroLink',
        importance: Notifications.AndroidImportance.DEFAULT,
        vibrationPattern: [0, 200, 150, 200],
        lightColor: '#064E3B'
      });
    }

    const existing = await Notifications.getPermissionsAsync();
    let finalStatus = existing.status;
    if (finalStatus !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      finalStatus = requested.status;
    }
    if (finalStatus !== 'granted') {
      return { status: 'denied', reason: 'permission_not_granted' };
    }

    const easProjectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      (Constants as unknown as { easConfig?: { projectId?: string } }).easConfig?.projectId ??
      '17e4157c-9174-4b4b-90da-0bb9b8cbc381';

    const tokenRes = await Notifications.getExpoPushTokenAsync({ projectId: easProjectId });
    const pushToken = tokenRes.data;
    if (!pushToken) {
      return { status: 'error', reason: 'empty_token' };
    }

    const platform = Platform.OS === 'ios' ? 'ios' : 'android';
    const apiRes = await mobileApiRequest('/notifications/device-tokens', {
      method: 'POST',
      idempotencyPrefix: 'mob-push-reg',
      body: { platform, pushToken }
    });

    if (apiRes.status === 401) {
      return { status: 'unauthenticated', token: pushToken };
    }
    if (!apiRes.ok) {
      return { status: 'error', token: pushToken, reason: `http_${apiRes.status}` };
    }

    await expoSecureSessionStorage.setItem(PUSH_TOKEN_STORE_KEY, pushToken);
    return { status: 'registered', token: pushToken };
  } catch (err) {
    return {
      status: 'error',
      reason: err instanceof Error ? err.message : String(err)
    };
  }
}

export async function unregisterPushTokenAsync(): Promise<void> {
  const token = await expoSecureSessionStorage.getItem(PUSH_TOKEN_STORE_KEY);
  if (!token) return;
  try {
    await mobileApiRequest('/notifications/device-tokens', {
      method: 'DELETE',
      idempotencyPrefix: 'mob-push-del',
      body: { pushToken: token }
    });
  } catch {
    // Offline: clear locally anyway
  }
  await expoSecureSessionStorage.removeItem(PUSH_TOKEN_STORE_KEY);
}

/** Resolves an AfroLink in-app route from a notification's data payload. */
export function resolveNotificationTargetRoute(data: Record<string, unknown> | undefined): string | null {
  if (!data) return null;
  const type = typeof data.notificationType === 'string' ? data.notificationType : '';
  if (type === 'chat_message') {
    return typeof data.conversationId === 'string' ? `/messages/${data.conversationId}` : '/messages';
  }
  if (type === 'security_new_device' || type === 'security_sessions_revoked') {
    return '/account/security';
  }
  if (
    type === 'partner_lead_assigned' ||
    type === 'partner_booking_received' ||
    type === 'partner_new_review' ||
    type === 'partner_kyb_decided' ||
    type === 'partner_campaign_budget_low' ||
    type === 'partner_subscription_expiring' ||
    type === 'partner_plan_activated' ||
    data.area === 'partner'
  ) {
    return '/partner/dashboard';
  }
  if (typeof data.requestId === 'string' && data.requestId) return `/requests/${data.requestId}`;
  if (typeof data.tripId === 'string' && data.tripId) return `/trips/${data.tripId}`;
  if (typeof data.listingSlug === 'string' && data.listingSlug) return `/listings/${data.listingSlug}`;
  return null;
}
