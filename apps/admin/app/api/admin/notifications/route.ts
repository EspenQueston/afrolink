import { getMemoryStore, syncMemoryStoreFromDisk } from '@afrolink/database';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext,
  parseAdminJsonBody
} from '@/lib/admin-api';

export interface AdminNotificationItem {
  id: string;
  category: 'booking' | 'subscription' | 'kyb' | 'report' | 'review' | 'request';
  severity: 'high' | 'normal';
  title: string;
  subtitle: string;
  href: string;
  createdAt: string;
  isRead: boolean;
}

interface AdminNotifUserState {
  readIds: Set<string>;
  deletedIds: Set<string>;
}

const NOTIF_STATE_KEY = '__afrolinkAdminNotifStateV1';

function getAdminNotifState(userId: string): AdminNotifUserState {
  const g = globalThis as unknown as Record<string, Map<string, AdminNotifUserState> | undefined>;
  if (!g[NOTIF_STATE_KEY]) {
    g[NOTIF_STATE_KEY] = new Map();
  }
  const map = g[NOTIF_STATE_KEY]!;
  if (!map.has(userId)) {
    map.set(userId, { readIds: new Set(), deletedIds: new Set() });
  }
  return map.get(userId)!;
}

function collectRawAlerts(): Omit<AdminNotificationItem, 'isRead'>[] {
  syncMemoryStoreFromDisk();
  const store = getMemoryStore();
  const items: Omit<AdminNotificationItem, 'isRead'>[] = [];

  for (const b of (store.directBookings ?? new Map()).values()) {
    if (b.status !== 'new') continue;
    items.push({
      id: `bk-${b.id}`,
      category: 'booking',
      severity: 'high',
      title: `Nouvelle réservation (${b.bookingType}) · ${b.listingName}`,
      subtitle: `${b.guestName} · ${b.phoneOrWhatsapp}`,
      href: '/bookings',
      createdAt: b.createdAt
    });
  }

  for (const tu of (store.creditTopUpRequests ?? new Map()).values()) {
    if (tu.status !== 'pending') continue;
    items.push({
      id: `tu-${tu.id}`,
      category: 'subscription',
      severity: 'high',
      title: `Top-Up +${tu.credits} crédits · ${tu.companyName}`,
      subtitle: `${tu.referenceCode} · ${tu.paymentMethod === 'alipay' ? 'Alipay' : 'WeChat Pay'} · ${tu.email}`,
      href: '/billing',
      createdAt: tu.createdAt
    });
  }

  for (const sub of (store.partnerSubscriptions ?? new Map()).values()) {
    if (sub.status !== 'pending') continue;
    items.push({
      id: `sub-${sub.id}`,
      category: 'subscription',
      severity: 'high',
      title: sub.paymentProofUrl
        ? `Preuve paiement QR reçue · ${sub.companyName}`
        : `Demande abonnement ${sub.planCode.toUpperCase()} · ${sub.companyName}`,
      subtitle: `${sub.contactName} · ${sub.email}`,
      href: '/billing',
      createdAt: sub.updatedAt || sub.createdAt
    });
  }

  for (const v of store.verificationCases.values()) {
    if (v.status !== 'open') continue;
    const org = store.organizations.get(v.organizationId);
    items.push({
      id: `kyb-${v.id}`,
      category: 'kyb',
      severity: 'high',
      title: `KYB dossier to review · ${org?.displayName ?? v.organizationId.slice(0, 8)}`,
      subtitle: `Target: ${v.targetTrustLevel} (${v.documentIds.length} doc${v.documentIds.length === 1 ? '' : 's'})`,
      href: '/verifications',
      createdAt: v.createdAt
    });
  }

  for (const n of store.notifications) {
    if (n.notificationType !== 'admin_device_unlock_request' || n.readAt) continue;
    const p = n.payload as Record<string, unknown>;
    items.push({
      id: `unlock-${n.id}`,
      category: 'report',
      severity: 'high',
      title: String(p.title ?? 'Device unlock request'),
      subtitle: String(p.body ?? 'A staff member requested device disconnection.'),
      href: '/account',
      createdAt: n.createdAt
    });
  }

  for (const r of store.reports.values()) {
    if (r.status !== 'open') continue;
    items.push({
      id: `rep-${r.id}`,
      category: 'report',
      severity: 'high',
      title:
        r.category === 'chat_abuse'
          ? 'Signalement conversation chiffrée'
          : `Signalement ${r.entityType} (${r.category})`,
      subtitle: r.description.slice(0, 90),
      href: '/moderation',
      createdAt: r.createdAt
    });
  }

  for (const rev of store.reviews.values()) {
    if (rev.status !== 'pending_moderation') continue;
    items.push({
      id: `rev-${rev.id}`,
      category: 'review',
      severity: 'normal',
      title: `Avis en attente · ${rev.listingSlug}`,
      subtitle: rev.comment.slice(0, 80),
      href: '/moderation',
      createdAt: rev.createdAt
    });
  }

  for (const req of store.serviceRequests.values()) {
    if (req.status !== 'consented' && req.status !== 'qualified') continue;
    const isAmbiguous = Boolean(req.routingAmbiguityReason);
    items.push({
      id: `req-${req.id}`,
      category: 'request',
      severity: isAmbiguous ? 'high' : 'normal',
      title: isAmbiguous
        ? `Manual assignment required · ${req.referenceCode}`
        : `B2B Quote (${req.requestType}) · ${req.city}`,
      subtitle: isAmbiguous ? req.routingAmbiguityReason! : req.summaryNeed.slice(0, 80),
      href: '/requests',
      createdAt: req.updatedAt || req.createdAt
    });
  }

  for (const conv of (store.chatConversations ?? new Map()).values()) {
    if (conv.routingTarget !== 'admin_concierge') continue;
    const msgs = store.chatMessages.get(conv.id) ?? [];
    const unreadBuyer = msgs.filter((m) => m.senderRole === 'buyer' && !m.readAt && !m.recalledAt).length;
    if (unreadBuyer === 0) continue;
    items.push({
      id: `conc-${conv.id}`,
      category: 'request',
      severity: 'high',
      title: `New message · ${conv.buyerDisplayName}`,
      subtitle: `${conv.partnerDisplayName} (${unreadBuyer} unread)`,
      href: '/concierge',
      createdAt: conv.lastMessageAt
    });
  }

  items.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return items;
}

/**
 * GET /api/admin/notifications
 * Query params:
 * - scope=bell (unread only, default) | all
 * - period=24h | 7d | 30d | all
 * - status=unread | read | all
 */
export async function GET(request: Request) {
  const { actor, requestId } = await getAdminRequestContext(request);
  try {
    if (!actor || actor.staffRoles.length === 0) {
      return adminJsonResponse({ error: 'FORBIDDEN', message: 'Staff access required.' }, 403);
    }
    const url = new URL(request.url);
    const scope = url.searchParams.get('scope') === 'all' ? 'all' : 'bell';
    const period = url.searchParams.get('period') ?? 'all';
    const statusFilter = url.searchParams.get('status') ?? (scope === 'bell' ? 'unread' : 'all');

    const userState = getAdminNotifState(actor.userId);
    const allActive: AdminNotificationItem[] = collectRawAlerts()
      .filter((it) => !userState.deletedIds.has(it.id))
      .map((it) => ({
        ...it,
        isRead: userState.readIds.has(it.id)
      }));

    const unreadCount = allActive.filter((i) => !i.isRead).length;

    const nowMs = Date.now();
    const periodCutoffMs =
      period === '24h'
        ? nowMs - 24 * 3600 * 1000
        : period === '7d'
          ? nowMs - 7 * 24 * 3600 * 1000
          : period === '30d'
            ? nowMs - 30 * 24 * 3600 * 1000
            : 0;

    let filtered = allActive;
    if (periodCutoffMs > 0) {
      filtered = filtered.filter((i) => {
        const ts = Date.parse(i.createdAt);
        return Number.isFinite(ts) && ts >= periodCutoffMs;
      });
    }
    if (statusFilter === 'unread') {
      filtered = filtered.filter((i) => !i.isRead);
    } else if (statusFilter === 'read') {
      filtered = filtered.filter((i) => i.isRead);
    }

    const adminEmail =
      process.env.AFROLINK_ADMIN_EMAIL?.trim() ||
      process.env.ADMIN_NOTIFICATION_EMAIL?.trim() ||
      'contact@afrolink.app';

    return adminJsonResponse(
      {
        items: scope === 'bell' ? filtered.slice(0, 20) : filtered,
        total: filtered.length,
        unreadCount,
        adminEmail,
        resendConfigured: Boolean(process.env.RESEND_API_KEY?.trim())
      },
      200,
      { 'X-Request-Id': requestId }
    );
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}

/**
 * PATCH /api/admin/notifications
 * { action: 'read' | 'read_all' | 'delete' | 'clear_all', id?: string }
 */
export async function PATCH(request: Request) {
  const { actor, requestId } = await getAdminRequestContext(request);
  try {
    if (!actor || actor.staffRoles.length === 0) {
      return adminJsonResponse({ error: 'FORBIDDEN', message: 'Staff access required.' }, 403);
    }
    const body = (await parseAdminJsonBody(request)) as { action?: string; id?: string };
    const userState = getAdminNotifState(actor.userId);
    const raw = collectRawAlerts();

    if (body.action === 'read' && typeof body.id === 'string') {
      userState.readIds.add(body.id);
    } else if (body.action === 'read_all') {
      for (const it of raw) userState.readIds.add(it.id);
    } else if (body.action === 'delete' && typeof body.id === 'string') {
      userState.deletedIds.add(body.id);
      userState.readIds.add(body.id);
    } else if (body.action === 'clear_all') {
      for (const it of raw) {
        userState.deletedIds.add(it.id);
        userState.readIds.add(it.id);
      }
    }

    const unreadCount = raw.filter(
      (it) => !userState.deletedIds.has(it.id) && !userState.readIds.has(it.id)
    ).length;

    return adminJsonResponse({ ok: true, unreadCount }, 200, { 'X-Request-Id': requestId });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}

/** POST /api/admin/notifications — dispatches an immediate Resend email digest of unread alerts. */
export async function POST(request: Request) {
  const { actor, requestId } = await getAdminRequestContext(request);
  try {
    if (!actor || actor.staffRoles.length === 0) {
      return adminJsonResponse({ error: 'FORBIDDEN', message: 'Staff access required.' }, 403);
    }
    const userState = getAdminNotifState(actor.userId);
    const items = collectRawAlerts().filter(
      (it) => !userState.deletedIds.has(it.id) && !userState.readIds.has(it.id)
    );
    const adminEmail =
      process.env.AFROLINK_ADMIN_EMAIL?.trim() ||
      process.env.ADMIN_NOTIFICATION_EMAIL?.trim() ||
      'contact@afrolink.app';
    const resendKey = process.env.RESEND_API_KEY?.trim();
    const fromEmail =
      process.env.RESEND_FROM_EMAIL?.trim() ||
      process.env.AFROLINK_FROM_EMAIL?.trim() ||
      'AfroLink <onboarding@resend.dev>';

    if (!resendKey) {
      return adminJsonResponse(
        { sent: false, status: 'logged_no_provider', to: adminEmail, count: items.length },
        200,
        { 'X-Request-Id': requestId }
      );
    }

    const rowsHtml =
      items.length === 0
        ? '<p style="color:#5F6E66;">Aucune notification non lue en attente.</p>'
        : items
            .slice(0, 15)
            .map(
              (it) =>
                `<li style="margin-bottom:8px;"><strong>[${it.category.toUpperCase()}]</strong> ${it.title}<br/><span style="color:#5F6E66;font-size:12px;">${it.subtitle}</span></li>`
            )
            .join('');

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:20px;border:1px solid #E2E7DC;border-radius:16px;">
        <p style="font-size:11px;font-weight:800;letter-spacing:1.2px;color:#064E3B;text-transform:uppercase;margin:0;">
          AfroLink Admin · Alertes non lues (${items.length})
        </p>
        <h2 style="margin:8px 0 14px;color:#0B1F17;">Résumé des notifications</h2>
        <ul style="padding-left:18px;margin:0;color:#0B1F17;font-size:13px;">${rowsHtml}</ul>
      </div>
    `;

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [adminEmail],
        subject: `[AfroLink Admin] ${items.length} notification(s) non lue(s)`,
        html
      })
    });

    return adminJsonResponse(
      { sent: res.ok, status: res.ok ? 'sent' : 'failed', to: adminEmail, count: items.length },
      200,
      { 'X-Request-Id': requestId }
    );
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}
