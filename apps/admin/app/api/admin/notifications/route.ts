import { getMemoryStore, syncMemoryStoreFromDisk } from '@afrolink/database';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext
} from '@/lib/admin-api';

export interface AdminNotificationItem {
  id: string;
  category: 'booking' | 'subscription' | 'kyb' | 'report' | 'review' | 'request';
  severity: 'high' | 'normal';
  title: string;
  subtitle: string;
  href: string;
  createdAt: string;
}

function collectAdminAlerts(): AdminNotificationItem[] {
  syncMemoryStoreFromDisk();
  const store = getMemoryStore();
  const items: AdminNotificationItem[] = [];

  // 1. New direct bookings (Hotel, Restaurant, Freight, Sourcing, Interpreter, Office)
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

  // 2. Pending Partner Subscriptions & QR Payment Proofs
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

  // 3. Open KYB Verification Cases
  for (const v of store.verificationCases.values()) {
    if (v.status !== 'open' && v.status !== 'pending_supplement') continue;
    const org = store.organizations.get(v.organizationId);
    items.push({
      id: `kyb-${v.id}`,
      category: 'kyb',
      severity: 'high',
      title: `Dossier KYB à vérifier · ${org?.displayName ?? v.organizationId.slice(0, 8)}`,
      subtitle: `Niveau cible : ${v.targetTrustLevel}`,
      href: '/verifications',
      createdAt: v.createdAt
    });
  }

  // 4. Open Moderation Reports (Chat abuse, Listings, Partners, Reviews)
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

  // 5. Reviews pending moderation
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

  // 6. B2B Service Requests awaiting qualification/assignment
  for (const req of store.serviceRequests.values()) {
    if (req.status !== 'consented' && req.status !== 'qualified') continue;
    items.push({
      id: `req-${req.id}`,
      category: 'request',
      severity: 'normal',
      title: `Devis B2B (${req.requestType}) · ${req.city}`,
      subtitle: req.summaryNeed.slice(0, 80),
      href: '/requests',
      createdAt: req.createdAt
    });
  }

  items.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return items;
}

/** GET /api/admin/notifications — unified real-time Admin Ops notification feed. */
export async function GET(request: Request) {
  const { actor, requestId } = await getAdminRequestContext(request);
  try {
    if (!actor || actor.staffRoles.length === 0) {
      return adminJsonResponse({ error: 'FORBIDDEN', message: 'Staff access required.' }, 403);
    }
    const items = collectAdminAlerts();
    const highPriorityCount = items.filter((i) => i.severity === 'high').length;
    const adminEmail =
      process.env.AFROLINK_ADMIN_EMAIL?.trim() ||
      process.env.ADMIN_NOTIFICATION_EMAIL?.trim() ||
      'contact@afrolink.app';

    return adminJsonResponse(
      {
        items: items.slice(0, 25),
        total: items.length,
        highPriorityCount,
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

/** POST /api/admin/notifications — dispatches an immediate Resend email digest of active alerts to the Admin inbox. */
export async function POST(request: Request) {
  const { actor, requestId } = await getAdminRequestContext(request);
  try {
    if (!actor || actor.staffRoles.length === 0) {
      return adminJsonResponse({ error: 'FORBIDDEN', message: 'Staff access required.' }, 403);
    }
    const items = collectAdminAlerts();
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
        ? '<p style="color:#5F6E66;">Aucune alerte critique en attente pour le moment.</p>'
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
          AfroLink Admin · Alertes prioritaires (${items.length})
        </p>
        <h2 style="margin:8px 0 14px;color:#0B1F17;">Résumé des notifications en attente</h2>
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
        subject: `[AfroLink Admin] ${items.length} notification(s) en attente`,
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
