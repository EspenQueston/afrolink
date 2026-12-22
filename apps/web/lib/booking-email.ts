import type { DirectBookingRequestInput } from '@afrolink/schemas';

export interface AdminEmailDispatchResult {
  to: string;
  status: 'sent' | 'logged_no_provider' | 'failed';
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Sends a direct email notification to the AfroLink Admin inbox whenever a
 * Hotel or Restaurant booking is submitted.
 *
 * Uses Resend HTTPS API when `RESEND_API_KEY` is configured; otherwise logs
 * cleanly (`logged_no_provider`) without ever blocking the user's booking.
 */
export async function notifyAdminOfBooking(params: {
  referenceCode: string;
  listingName: string;
  input: DirectBookingRequestInput;
}): Promise<AdminEmailDispatchResult> {
  const adminEmail =
    process.env.AFROLINK_ADMIN_EMAIL?.trim() ||
    process.env.ADMIN_NOTIFICATION_EMAIL?.trim() ||
    'contact@afrolink.app';
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    process.env.AFROLINK_FROM_EMAIL?.trim() ||
    process.env.AFROLINK_EMAIL_FROM?.trim() ||
    'AfroLink <onboarding@resend.dev>';

  const { referenceCode, listingName, input } = params;
  const typeLabels: Record<DirectBookingRequestInput['bookingType'], string> = {
    hotel: 'Hôtel',
    restaurant: 'Restaurant',
    freight: 'Fret & Cargo',
    sourcing: 'Sourcing & QC',
    interpreter: 'Interprète',
    office: 'Bureau / Conseil'
  };
  const subject = `[AfroLink] Nouvelle demande ${typeLabels[input.bookingType]} — ${listingName} (${referenceCode})`;

  const detailLines =
    input.bookingType === 'hotel'
      ? [
          `Chambre / Unité : ${input.unitName}`,
          `Nombre de chambres : ${input.roomCount}`,
          `Entrée : ${input.checkIn} (dès 12h00)`,
          `Sortie : ${input.checkOut} (max 14h00)`
        ]
      : input.bookingType === 'restaurant'
        ? [
            `Date : ${input.reservationDate}`,
            `Heure : ${input.reservationTime}`,
            `Personnes : ${input.partySize}`
          ]
        : input.bookingType === 'freight'
          ? [
              `Destination : ${input.destinationCountry}`,
              `Mode : ${input.shippingMode}`,
              `Volume / Poids : ${input.volumeOrWeight}`,
              `Marchandise : ${input.goodsType}`,
              ...(input.estimatedCostUsd ? [`Estimation : ~$${input.estimatedCostUsd}`] : [])
            ]
          : input.bookingType === 'sourcing'
            ? [
                `Secteur : ${input.productCategory}`,
                `Service : ${input.serviceType}`,
                ...(input.estimatedBudgetUsd ? [`Budget commande : $${input.estimatedBudgetUsd}`] : []),
                ...(input.notes ? [`Note : ${input.notes}`] : [])
              ]
            : input.bookingType === 'office'
              ? [
                  `Type : ${input.visitType}`,
                  `Date souhaitée : ${input.visitDate}`,
                  `Équipe / Personnes : ${input.teamSize}`,
                  ...(input.notes ? [`Note : ${input.notes}`] : [])
                ]
              : [
                  `Langues : ${input.languagePair}`,
                  `Mission : ${input.missionType}`,
                  `Ville : ${input.targetCity}`,
                  `Début : ${input.startDate} (${input.days} jour(s))`,
                  ...(input.estimatedCostCny ? [`Estimation : ~¥${input.estimatedCostCny}`] : [])
                ];

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:540px;margin:0 auto;padding:20px;border:1px solid #E2E7DC;border-radius:16px;">
      <p style="font-size:11px;font-weight:800;letter-spacing:1.2px;color:#064E3B;text-transform:uppercase;margin:0;">
        AfroLink · Nouvelle Réservation (${escapeHtml(referenceCode)})
      </p>
      <h2 style="margin:6px 0 14px;color:#0B1F17;">${escapeHtml(listingName)}</h2>
      <p style="margin:4px 0;"><strong>Client :</strong> ${escapeHtml(input.guestName)}</p>
      <p style="margin:4px 0;"><strong>Téléphone / WhatsApp :</strong> ${escapeHtml(input.phoneOrWhatsapp)}</p>
      ${detailLines.map((l) => `<p style="margin:4px 0;">${escapeHtml(l)}</p>`).join('')}
      <hr style="border:none;border-top:1px solid #E2E7DC;margin:16px 0;" />
      <p style="font-size:12px;color:#5F6E66;margin:0;">Consultez et gérez cette réservation dans votre Admin Panel → Bookings.</p>
    </div>
  `;

  if (!resendKey) {
    return { to: adminEmail, status: 'logged_no_provider' };
  }

  const idempotencyKey = `booking-admin-${referenceCode}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [adminEmail],
          subject,
          html
        })
      });
      if (res.ok) {
        return { to: adminEmail, status: 'sent' };
      }
      if ((res.status === 429 || res.status >= 500) && attempt === 0) {
        const retryAfter = Number(res.headers.get('retry-after') ?? '1');
        await new Promise((r) => setTimeout(r, Math.min(Math.max(retryAfter, 1), 3) * 1000));
        continue;
      }
      return { to: adminEmail, status: 'failed' };
    } catch {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 500));
        continue;
      }
      return { to: adminEmail, status: 'failed' };
    }
  }
  return { to: adminEmail, status: 'failed' };
}

/**
 * Sends a direct Resend email alert to the AfroLink Admin inbox whenever a
 * partner requests activation of a B2B plan (Starter / Verified / Growth / Business).
 */
export async function notifyAdminOfPartnerPlanRequest(params: {
  referenceCode: string;
  planCode: 'starter' | 'verified' | 'growth' | 'business';
  companyName: string;
  contactName: string;
  phoneOrWechat: string;
  email: string;
  cityCode: string;
  notes?: string | null;
  paymentMethod?: 'wechat_pay' | 'alipay' | 'bank_transfer' | 'free' | null;
  paymentProofUrl?: string | null;
}): Promise<AdminEmailDispatchResult> {
  const adminEmail =
    process.env.AFROLINK_ADMIN_EMAIL?.trim() ||
    process.env.ADMIN_NOTIFICATION_EMAIL?.trim() ||
    'contact@afrolink.app';
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    process.env.AFROLINK_FROM_EMAIL?.trim() ||
    process.env.AFROLINK_EMAIL_FROM?.trim() ||
    'AfroLink <onboarding@resend.dev>';

  const planLabels: Record<typeof params.planCode, string> = {
    starter: 'Starter',
    verified: 'Verified (KYB)',
    growth: 'Growth (Populaire)',
    business: 'Business (Multi-sites)'
  };
  const paymentLabels: Record<string, string> = {
    wechat_pay: 'WeChat Pay (QR)',
    alipay: 'Alipay (QR)',
    bank_transfer: 'Virement',
    free: 'Gratuit'
  };
  const paymentLabel = params.paymentMethod ? (paymentLabels[params.paymentMethod] ?? params.paymentMethod) : null;
  const subject = `[AfroLink] Demande Plan B2B ${planLabels[params.planCode]} — ${params.companyName} (${params.referenceCode})`;
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:540px;margin:0 auto;padding:20px;border:1px solid #E2E7DC;border-radius:16px;">
      <p style="font-size:11px;font-weight:800;letter-spacing:1.2px;color:#064E3B;text-transform:uppercase;margin:0;">
        AfroLink · Demande Plan Partenaire (${escapeHtml(params.referenceCode)})
      </p>
      <h2 style="margin:6px 0 14px;color:#0B1F17;">Plan ${escapeHtml(planLabels[params.planCode])} — ${escapeHtml(params.companyName)}</h2>
      <p style="margin:4px 0;"><strong>Contact :</strong> ${escapeHtml(params.contactName)}</p>
      <p style="margin:4px 0;"><strong>Téléphone / WhatsApp / WeChat :</strong> ${escapeHtml(params.phoneOrWechat)}</p>
      <p style="margin:4px 0;"><strong>Email :</strong> ${escapeHtml(params.email)}</p>
      <p style="margin:4px 0;"><strong>Ville :</strong> ${escapeHtml(params.cityCode)}</p>
      ${paymentLabel ? `<p style="margin:4px 0;"><strong>Paiement :</strong> ${escapeHtml(paymentLabel)}</p>` : ''}
      ${params.paymentProofUrl ? `<p style="margin:6px 0;"><strong>Preuve de paiement :</strong> <a href="${escapeHtml(params.paymentProofUrl)}" style="color:#064E3B;font-weight:700;">Ouvrir le justificatif</a></p>` : ''}
      ${params.notes ? `<p style="margin:4px 0;"><strong>Note :</strong> ${escapeHtml(params.notes)}</p>` : ''}
      <hr style="border:none;border-top:1px solid #E2E7DC;margin:16px 0;" />
      <p style="font-size:12px;color:#5F6E66;margin:0;">Activez ce plan en 1 clic dans votre Admin Panel → Offres &amp; Facturation (/billing).</p>
    </div>
  `;

  if (!resendKey) {
    return { to: adminEmail, status: 'logged_no_provider' };
  }

  const idempotencyKey = `partner-plan-${params.referenceCode}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [adminEmail],
          subject,
          html
        })
      });
      if (res.ok) return { to: adminEmail, status: 'sent' };
      if ((res.status === 429 || res.status >= 500) && attempt === 0) {
        const retryAfter = Number(res.headers.get('retry-after') ?? '1');
        await new Promise((r) => setTimeout(r, Math.min(Math.max(retryAfter, 1), 3) * 1000));
        continue;
      }
      return { to: adminEmail, status: 'failed' };
    } catch {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 500));
        continue;
      }
      return { to: adminEmail, status: 'failed' };
    }
  }
  return { to: adminEmail, status: 'failed' };
}

/**
 * Dispatches a platform update email via Resend to registered user/partner accounts.
 */
export async function sendPlatformUpdateEmails(params: {
  announcementId: string;
  titleFr: string;
  titleEn: string;
  bodyFr: string;
  bodyEn: string;
  ctaHref?: string | null;
  recipients: Array<{ email: string; displayName: string; locale: string }>;
}): Promise<{ sentCount: number; skippedNoProvider: boolean }> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    process.env.AFROLINK_FROM_EMAIL?.trim() ||
    process.env.AFROLINK_EMAIL_FROM?.trim() ||
    'AfroLink <onboarding@resend.dev>';
  const webUrl = (process.env.NEXT_PUBLIC_WEB_URL?.trim() || 'http://localhost:3100').replace(
    /\/+$/,
    ''
  );

  if (!resendKey || params.recipients.length === 0) {
    return { sentCount: 0, skippedNoProvider: !resendKey };
  }

  let sentCount = 0;
  for (const r of params.recipients.slice(0, 50)) {
    const isEn = r.locale === 'en';
    const title = isEn ? params.titleEn : params.titleFr;
    const body = isEn ? params.bodyEn : params.bodyFr;
    const ctaUrl = params.ctaHref
      ? `${webUrl}/${isEn ? 'en' : 'fr'}${params.ctaHref.startsWith('/') ? params.ctaHref : `/${params.ctaHref}`}`
      : `${webUrl}/${isEn ? 'en' : 'fr'}`;
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:540px;margin:0 auto;padding:20px;border:1px solid #E2E7DC;border-radius:16px;">
        <p style="font-size:11px;font-weight:800;letter-spacing:1.2px;color:#064E3B;text-transform:uppercase;margin:0;">
          AfroLink · ${isEn ? 'Platform Update' : 'Nouveauté Plateforme'}
        </p>
        <h2 style="margin:8px 0 12px;color:#0B1F17;">${escapeHtml(title)}</h2>
        <p style="margin:0 0 16px;color:#4B5B53;line-height:1.5;">${escapeHtml(body)}</p>
        <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;background:#064E3B;color:#FFFFFF;text-decoration:none;font-weight:800;padding:10px 18px;border-radius:10px;font-size:13px;">
          ${isEn ? 'Discover on AfroLink →' : 'Découvrir sur AfroLink →'}
        </a>
      </div>
    `;
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': `ann-${params.announcementId}-${r.email.toLowerCase()}`
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [r.email],
          subject: `[AfroLink] ${title}`,
          html
        })
      });
      if (res.ok) sentCount += 1;
    } catch {
      // Continue remaining recipients
    }
  }
  return { sentCount, skippedNoProvider: false };
}

/**
 * Sends a direct high-priority email alert to the AfroLink Admin inbox
 * for critical platform events (abuse reports, chat flags, KYB submissions, B2B quote requests).
 */
export async function notifyAdminCriticalEvent(params: {
  category: 'Abus & Modération' | 'Signalement Chat' | 'Vérification KYB' | 'Nouveau Devis B2B';
  title: string;
  details: string[];
  adminPath: string;
  idempotencyKey?: string;
}): Promise<AdminEmailDispatchResult> {
  const adminEmail =
    process.env.AFROLINK_ADMIN_EMAIL?.trim() ||
    process.env.ADMIN_NOTIFICATION_EMAIL?.trim() ||
    'contact@afrolink.app';
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    process.env.AFROLINK_FROM_EMAIL?.trim() ||
    process.env.AFROLINK_EMAIL_FROM?.trim() ||
    'AfroLink <onboarding@resend.dev>';
  const adminUrl = (process.env.NEXT_PUBLIC_ADMIN_URL ?? 'http://localhost:3101').replace(/\/+$/, '');
  const link = `${adminUrl}${params.adminPath.startsWith('/') ? params.adminPath : `/${params.adminPath}`}`;

  if (!resendKey) {
    return { to: adminEmail, status: 'logged_no_provider' };
  }

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:540px;margin:0 auto;padding:20px;border:1px solid #E2E7DC;border-radius:16px;">
      <p style="font-size:11px;font-weight:800;letter-spacing:1.2px;color:#B45309;text-transform:uppercase;margin:0;">
        AfroLink Admin · ${escapeHtml(params.category)}
      </p>
      <h2 style="margin:8px 0 12px;color:#0B1F17;">${escapeHtml(params.title)}</h2>
      <ul style="padding-left:18px;margin:0 0 16px;color:#4B5B53;font-size:13px;line-height:1.5;">
        ${params.details.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}
      </ul>
      <a href="${escapeHtml(link)}" style="display:inline-block;background:#064E3B;color:#FFFFFF;text-decoration:none;font-weight:800;padding:10px 18px;border-radius:10px;font-size:13px;">
        Ouvrir dans l’Admin Panel →
      </a>
    </div>
  `;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
        ...(params.idempotencyKey ? { 'Idempotency-Key': params.idempotencyKey } : {})
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [adminEmail],
        subject: `[AfroLink Admin] ${params.category} — ${params.title}`,
        html
      })
    });
    return { to: adminEmail, status: res.ok ? 'sent' : 'failed' };
  } catch {
    return { to: adminEmail, status: 'failed' };
  }
}
