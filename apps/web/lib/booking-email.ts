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
    'admin@afrolink.example';
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    process.env.AFROLINK_FROM_EMAIL?.trim() || 'AfroLink Bookings <bookings@afrolink.example>';

  const { referenceCode, listingName, input } = params;
  const isHotel = input.bookingType === 'hotel';
  const subject = `[AfroLink] Nouvelle réservation ${isHotel ? 'Hôtel' : 'Restaurant'} — ${listingName} (${referenceCode})`;

  const detailLines = isHotel
    ? [
        `Chambre / Unité : ${input.unitName}`,
        `Nombre de chambres : ${input.roomCount}`,
        `Entrée : ${input.checkIn} (dès 12h00)`,
        `Sortie : ${input.checkOut} (max 14h00)`
      ]
    : [
        `Date : ${input.reservationDate}`,
        `Heure : ${input.reservationTime}`,
        `Personnes : ${input.partySize}`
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

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [adminEmail],
        subject,
        html
      })
    });
    return { to: adminEmail, status: res.ok ? 'sent' : 'failed' };
  } catch {
    return { to: adminEmail, status: 'failed' };
  }
}
