#!/usr/bin/env node
/**
 * Pushes AfroLink's Auth configuration to Supabase Cloud via the Management API:
 * - Site URL & Redirect URL allowlist (works on Free tier immediately with --urls-only)
 * - Optional Custom SMTP settings (unlocks custom email templates on Free tier + branded sender)
 * - All 5 AfroLink branded HTML email templates & subjects
 *
 * Usage:
 *   $env:SUPABASE_ACCESS_TOKEN="sbp_..."
 *   pnpm auth:push-emails
 *   pnpm auth:push-emails -- --urls-only
 *
 * Optional SMTP env vars (configure Custom SMTP + push templates in 1 command):
 *   SMTP_HOST          (e.g. smtp.resend.com, smtp-relay.brevo.com, smtp.gmail.com)
 *   SMTP_PORT          (default 465 or 587)
 *   SMTP_USER          (e.g. resend, your Brevo login, or your Gmail address)
 *   SMTP_PASS          (API key or Gmail App Password)
 *   SMTP_SENDER_EMAIL  (e.g. no-reply@afrolink.com or bizkey2024@gmail.com)
 *   SMTP_SENDER_NAME   (default "AfroLink")
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const templatesDir = path.join(repoRoot, 'supabase', 'templates');

function readTemplate(filename) {
  return fs.readFileSync(path.join(templatesDir, filename), 'utf8');
}

async function uploadBrandIcon(projectRef, accessToken) {
  const iconPath = path.join(repoRoot, 'apps', 'web', 'public', 'brand', 'afrolink-app-icon.png');
  if (!fs.existsSync(iconPath)) return { uploaded: false, reason: 'icon_missing' };

  const keysRes = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/api-keys`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!keysRes.ok) return { uploaded: false, reason: `api_keys_http_${keysRes.status}` };
  const keys = await keysRes.json();
  const serviceKey = Array.isArray(keys)
    ? keys.find((k) => k?.name === 'service_role' && typeof k?.api_key === 'string')?.api_key
    : null;
  if (!serviceKey) return { uploaded: false, reason: 'no_service_role_key' };

  const bytes = fs.readFileSync(iconPath);
  const uploadRes = await fetch(
    `https://${projectRef}.supabase.co/storage/v1/object/listing-media-public/brand/afrolink-app-icon.png`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
        'Content-Type': 'image/png',
        'x-upsert': 'true'
      },
      body: bytes
    }
  );
  if (!uploadRes.ok) {
    return { uploaded: false, reason: `storage_http_${uploadRes.status}` };
  }
  return {
    uploaded: true,
    publicUrl: `https://${projectRef}.supabase.co/storage/v1/object/public/listing-media-public/brand/afrolink-app-icon.png`
  };
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const urlsOnly = args.has('--urls-only');

  const token = process.env.SUPABASE_ACCESS_TOKEN?.trim();
  const projectRef = (process.env.SUPABASE_PROJECT_REF ?? 'ydrdrbovovvhigbbxwqt').trim();
  const siteUrl = (process.env.AFROLINK_SITE_URL ?? 'http://localhost:3100').replace(/\/+$/, '');

  if (!token) {
    console.error(
      [
        'Missing SUPABASE_ACCESS_TOKEN.',
        '1. Create a Personal Access Token at https://supabase.com/dashboard/account/tokens',
        '2. Run:',
        '   $env:SUPABASE_ACCESS_TOKEN="sbp_..."',
        '   pnpm auth:push-emails'
      ].join('\n')
    );
    process.exitCode = 1;
    return;
  }

  const payload = {
    site_url: siteUrl,
    uri_allow_list: [
      `${siteUrl}/**`,
      'http://localhost:3100/**',
      'http://localhost:3101/**',
      'afrolink://**'
    ].join(',')
  };

  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpSenderEmail = process.env.SMTP_SENDER_EMAIL?.trim();
  const smtpSenderName = (process.env.SMTP_SENDER_NAME ?? 'AfroLink').trim();
  const smtpPort = Number(process.env.SMTP_PORT ?? 465);

  if (smtpHost && smtpUser && smtpPass && smtpSenderEmail) {
    payload.smtp_host = smtpHost;
    payload.smtp_port = String(smtpPort);
    payload.smtp_user = smtpUser;
    payload.smtp_pass = smtpPass;
    payload.smtp_admin_email = smtpSenderEmail;
    payload.smtp_sender_name = smtpSenderName;
    payload.smtp_max_frequency = 60;
  }

  if (!urlsOnly) {
    Object.assign(payload, {
      mailer_subjects_confirmation: 'AfroLink · Confirmez votre adresse e-mail / Confirm your email',
      mailer_templates_confirmation_content: readTemplate('confirmation.html'),
      mailer_subjects_recovery: 'AfroLink · Réinitialisation du mot de passe / Password reset',
      mailer_templates_recovery_content: readTemplate('recovery.html'),
      mailer_subjects_email_change: 'AfroLink · Confirmez votre nouvelle adresse / Confirm your new email',
      mailer_templates_email_change_content: readTemplate('email_change.html'),
      mailer_subjects_magic_link: 'AfroLink · Votre lien de connexion / Your sign-in link',
      mailer_templates_magic_link_content: readTemplate('magic_link.html'),
      mailer_subjects_invite: "AfroLink · Invitation à rejoindre la plateforme / You're invited",
      mailer_templates_invite_content: readTemplate('invite.html')
    });
  }

  const brandIcon = urlsOnly ? { uploaded: false, reason: 'skipped_urls_only' } : await uploadBrandIcon(projectRef, token);

  const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/config/auth`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const detail = await res.text();
    if (res.status === 400 && detail.includes('entitlement_required')) {
      console.error(
        [
          `[push-supabase-auth-config] Supabase Free tier requires Custom SMTP before editing email templates.`,
          `Configure free Custom SMTP (Resend / Brevo / Gmail App Password) either:`,
          `  A) In Dashboard: https://supabase.com/dashboard/project/${projectRef}/auth/smtp`,
          `     then re-run: pnpm auth:push-emails`,
          `  B) Or pass SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SENDER_EMAIL in env and re-run.`,
          `Tip: run "pnpm auth:push-emails -- --urls-only" now to update Site URL & Redirect URLs first.`
        ].join('\n')
      );
      process.exitCode = 1;
      return;
    }
    throw new Error(`Supabase Management API returned HTTP ${res.status}: ${detail}`);
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        projectRef,
        siteUrl,
        brandIcon,
        smtpConfigured: Boolean(smtpHost && smtpUser && smtpPass && smtpSenderEmail),
        templatesUpdated: urlsOnly ? [] : ['confirmation', 'recovery', 'email_change', 'magic_link', 'invite']
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(`[push-supabase-auth-config] ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
