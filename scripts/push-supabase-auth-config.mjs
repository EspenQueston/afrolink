#!/usr/bin/env node
/**
 * Pushes AfroLink's branded Auth email templates, subjects, site_url, and
 * redirect URL allowlist to a Supabase Cloud project via the Management API.
 *
 * Usage (requires a Supabase Personal Access Token from https://supabase.com/dashboard/account/tokens):
 *   $env:SUPABASE_ACCESS_TOKEN="sbp_..."
 *   pnpm auth:push-emails
 *
 * Optional overrides:
 *   SUPABASE_PROJECT_REF (defaults to ydrdrbovovvhigbbxwqt)
 *   AFROLINK_SITE_URL    (defaults to http://localhost:3100)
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

async function main() {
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
        '   pnpm auth:push-emails',
        '',
        'Or paste the HTML files from supabase/templates/*.html directly in:',
        `https://supabase.com/dashboard/project/${projectRef}/auth/templates`
      ].join('\n')
    );
    process.exit(1);
  }

  const payload = {
    site_url: siteUrl,
    uri_allow_list: [
      `${siteUrl}/**`,
      'http://localhost:3100/**',
      'http://localhost:3101/**',
      'afrolink://**'
    ].join(','),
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
  };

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
    throw new Error(`Supabase Management API returned HTTP ${res.status}: ${detail}`);
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        projectRef,
        siteUrl,
        templatesUpdated: ['confirmation', 'recovery', 'email_change', 'magic_link', 'invite'],
        note: 'To replace "Supabase Auth <noreply@mail.app.supabase.io>" with "AfroLink <no-reply@your-domain>", configure Custom SMTP (Resend/Postmark/Brevo) in Supabase Dashboard -> Project Settings -> Authentication -> SMTP Settings.'
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(`[push-supabase-auth-config] ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
