import crypto from 'node:crypto';
import type { StaffRoleKey } from '@afrolink/schemas';

export function hashInviteToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
}

export function hashStaffPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyStaffPassword(password: string, salt: string, expectedHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

const ROLE_LABELS: Record<StaffRoleKey, string> = {
  admin: 'Administrator',
  verifier: 'KYB Verifier',
  moderator: 'Moderator',
  editor: 'Catalog Editor',
  sales: 'Partner Ops'
};

export async function sendTeamInvitationEmail(params: {
  toEmail: string;
  displayName: string;
  roleKey: StaffRoleKey;
  invitedByEmail: string;
  inviteUrl: string;
  expiresAtIso: string;
}): Promise<{ delivered: boolean; provider: 'resend' | 'manual_link' }> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    process.env.AFROLINK_EMAIL_FROM?.trim() || 'AfroLink Admin <onboarding@resend.dev>';
  const roleLabel = ROLE_LABELS[params.roleKey] ?? params.roleKey;
  const expiryDate = params.expiresAtIso.slice(0, 10);

  if (!resendKey) {
    return { delivered: false, provider: 'manual_link' };
  }

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;background:#0B1F17;color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #1E3A2F">
      <div style="background:#064E3B;padding:24px 28px">
        <p style="margin:0;font-size:11px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#F59E0B">AfroLink Back-Office</p>
        <h1 style="margin:6px 0 0;font-size:20px;font-weight:900;color:#FFFFFF">You are invited to join the Admin Team</h1>
      </div>
      <div style="padding:24px 28px;font-size:14px;line-height:1.6;color:#E5ECE8">
        <p style="margin:0 0 12px">Hello <strong>${params.displayName}</strong>,</p>
        <p style="margin:0 0 16px"><strong>${params.invitedByEmail}</strong> invited you to join the AfroLink Admin Panel as <strong>${roleLabel}</strong>.</p>
        <p style="margin:0 0 20px">
          <a href="${params.inviteUrl}" style="display:inline-block;background:#F59E0B;color:#0B1F17;font-weight:800;text-decoration:none;padding:12px 22px;border-radius:10px">
            Accept Invitation &amp; Set Password →
          </a>
        </p>
        <p style="margin:0;font-size:12px;color:#9EB3A9">This invitation link expires on ${expiryDate}. Dedicated team emails are isolated from regular buyer/partner accounts.</p>
      </div>
    </div>
  `.trim();

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [params.toEmail],
        subject: `AfroLink Admin Team Invitation — ${roleLabel}`,
        html
      })
    });
    return { delivered: res.ok, provider: res.ok ? 'resend' : 'manual_link' };
  } catch {
    return { delivered: false, provider: 'manual_link' };
  }
}
