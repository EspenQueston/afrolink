#!/usr/bin/env node
/**
 * Pushes AfroLink's Auth configuration to Supabase Cloud via the Management API:
 * - Site URL & Redirect URL allowlist (works on Free tier immediately with --urls-only)
 * - Optional Custom SMTP settings (unlocks custom email templates on Free tier + branded sender)
 * - Uploads AfroLink PNG emblem to `listing-media-public/brand/afrolink-app-icon.png`
 * - Pushes all 5 AfroLink branded HTML email templates & subjects
 *
 * Automatically honors HTTPS_PROXY / HTTP_PROXY AND Windows System Proxy (e.g. Clash 127.0.0.1:7890)
 * via a built-in HTTP CONNECT tunnel so it never fails with undici `fetch failed`.
 *
 * Usage:
 *   $env:SUPABASE_ACCESS_TOKEN="sbp_..."
 *   pnpm auth:push-emails
 *   pnpm auth:push-emails -- --urls-only
 *   pnpm auth:push-emails -- --skip-icon
 */
import { execFileSync } from 'node:child_process';
import dns from 'node:dns';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import tls from 'node:tls';
import { fileURLToPath } from 'node:url';

dns.setDefaultResultOrder('ipv4first');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const templatesDir = path.join(repoRoot, 'supabase', 'templates');

function readTemplate(filename) {
  return fs.readFileSync(path.join(templatesDir, filename), 'utf8');
}

function detectWindowsSystemProxy() {
  if (process.platform !== 'win32') return null;
  try {
    const out = execFileSync(
      'reg',
      ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    );
    const enabledMatch = /ProxyEnable\s+REG_DWORD\s+0x([0-9a-fA-F]+)/.exec(out);
    if (!enabledMatch || Number.parseInt(enabledMatch[1], 16) !== 1) return null;
    const serverMatch = /ProxyServer\s+REG_SZ\s+([^\r\n]+)/.exec(out);
    if (!serverMatch) return null;
    let raw = serverMatch[1].trim();
    if (!raw) return null;
    // Handle per-protocol entries like "http=127.0.0.1:7890;https=127.0.0.1:7890"
    if (raw.includes('=')) {
      const entries = Object.fromEntries(
        raw
          .split(';')
          .map((part) => part.trim().split('='))
          .filter((kv) => kv.length === 2)
      );
      raw = entries.https || entries.http || '';
    }
    if (!raw) return null;
    return /^https?:\/\//i.test(raw) ? raw : `http://${raw}`;
  } catch {
    return null;
  }
}

function resolveProxyUrl() {
  const fromEnv =
    process.env.HTTPS_PROXY?.trim() ||
    process.env.https_proxy?.trim() ||
    process.env.HTTP_PROXY?.trim() ||
    process.env.http_proxy?.trim() ||
    null;
  if (fromEnv) return fromEnv;
  return detectWindowsSystemProxy();
}

/**
 * Low-level HTTPS request with native HTTP CONNECT proxy support and IPv4-first DNS.
 * Returns { status, ok, text(), json() }.
 */
function rawHttpsRequest(urlString, { method = 'GET', headers = {}, body = null, proxyUrl = null, timeoutMs = 25000 } = {}) {
  return new Promise((resolve, reject) => {
    const target = new URL(urlString);
    const targetPort = Number(target.port || (target.protocol === 'https:' ? 443 : 80));
    const bodyBuf =
      body === null || body === undefined
        ? null
        : Buffer.isBuffer(body)
          ? body
          : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body), 'utf8');

    const reqHeaders = { ...headers };
    if (bodyBuf && !Object.keys(reqHeaders).some((k) => k.toLowerCase() === 'content-length')) {
      reqHeaders['Content-Length'] = String(bodyBuf.byteLength);
    }

    const sendOnSocket = (socket) => {
      const req = https.request(
        {
          hostname: target.hostname,
          port: targetPort,
          path: `${target.pathname}${target.search}`,
          method,
          headers: reqHeaders,
          servername: target.hostname,
          ...(socket ? { createConnection: () => socket } : {})
        },
        (res) => {
          const chunks = [];
          res.on('data', (chunk) => chunks.push(chunk));
          res.on('end', () => {
            const rawText = Buffer.concat(chunks).toString('utf8');
            const status = res.statusCode ?? 0;
            resolve({
              status,
              ok: status >= 200 && status < 300,
              text: async () => rawText,
              json: async () => JSON.parse(rawText)
            });
          });
        }
      );

      req.setTimeout(timeoutMs, () => {
        req.destroy(new Error(`Request timed out after ${timeoutMs}ms (${method} ${target.hostname})`));
      });
      req.on('error', reject);
      if (bodyBuf) req.write(bodyBuf);
      req.end();
    };

    if (!proxyUrl) {
      sendOnSocket(null);
      return;
    }

    const proxy = new URL(proxyUrl);
    const connectHeaders = { Host: `${target.hostname}:${targetPort}` };
    if (proxy.username || proxy.password) {
      const creds = Buffer.from(
        `${decodeURIComponent(proxy.username)}:${decodeURIComponent(proxy.password)}`
      ).toString('base64');
      connectHeaders['Proxy-Authorization'] = `Basic ${creds}`;
    }

    const proxyReq = http.request({
      host: proxy.hostname,
      port: Number(proxy.port || 80),
      method: 'CONNECT',
      path: `${target.hostname}:${targetPort}`,
      headers: connectHeaders
    });

    proxyReq.setTimeout(timeoutMs, () => {
      proxyReq.destroy(new Error(`Proxy CONNECT timed out (${proxy.hostname}:${proxy.port})`));
    });

    proxyReq.on('connect', (proxyRes, socket) => {
      if (proxyRes.statusCode !== 200) {
        socket.destroy();
        reject(new Error(`Proxy CONNECT failed with HTTP ${proxyRes.statusCode}`));
        return;
      }
      const tlsSocket = tls.connect({
        socket,
        servername: target.hostname
      });
      tlsSocket.on('error', reject);
      sendOnSocket(tlsSocket);
    });

    proxyReq.on('error', reject);
    proxyReq.end();
  });
}

async function httpRequest(urlString, options = {}) {
  const proxyUrl = resolveProxyUrl();
  if (proxyUrl) {
    try {
      return await rawHttpsRequest(urlString, { ...options, proxyUrl });
    } catch (proxyErr) {
      // Fallback to direct connection if local proxy isn't listening
      try {
        return await rawHttpsRequest(urlString, { ...options, proxyUrl: null });
      } catch (directErr) {
        const msg = `Proxy (${proxyUrl}) error: ${proxyErr.message}; Direct error: ${directErr.message}`;
        throw new Error(msg);
      }
    }
  }
  return rawHttpsRequest(urlString, { ...options, proxyUrl: null });
}

async function uploadBrandIcon(projectRef, accessToken) {
  const iconPath = path.join(repoRoot, 'apps', 'web', 'public', 'brand', 'afrolink-app-icon.png');
  if (!fs.existsSync(iconPath)) return { uploaded: false, reason: 'icon_missing' };

  try {
    const keysRes = await httpRequest(`https://api.supabase.com/v1/projects/${projectRef}/api-keys`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (!keysRes.ok) return { uploaded: false, reason: `api_keys_http_${keysRes.status}` };
    const keys = await keysRes.json();
    const serviceKey = Array.isArray(keys)
      ? keys.find((k) => k?.name === 'service_role' && typeof k?.api_key === 'string')?.api_key
      : null;
    if (!serviceKey) return { uploaded: false, reason: 'no_service_role_key' };

    const bytes = fs.readFileSync(iconPath);
    const uploadRes = await httpRequest(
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
      const detail = await uploadRes.text();
      return { uploaded: false, reason: `storage_http_${uploadRes.status}: ${detail.slice(0, 160)}` };
    }
    return {
      uploaded: true,
      publicUrl: `https://${projectRef}.supabase.co/storage/v1/object/public/listing-media-public/brand/afrolink-app-icon.png`
    };
  } catch (err) {
    return {
      uploaded: false,
      reason: err instanceof Error ? err.message : String(err)
    };
  }
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const urlsOnly = args.has('--urls-only');
  const skipIcon = args.has('--skip-icon');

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

  const detectedProxy = resolveProxyUrl();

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

  const brandIcon =
    urlsOnly || skipIcon
      ? { uploaded: false, reason: urlsOnly ? 'skipped_urls_only' : 'skipped_flag' }
      : await uploadBrandIcon(projectRef, token);

  const res = await httpRequest(`https://api.supabase.com/v1/projects/${projectRef}/config/auth`, {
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
        proxyUsed: detectedProxy ?? 'direct',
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
  const cause = err && typeof err === 'object' && 'cause' in err && err.cause ? ` (cause: ${String(err.cause)})` : '';
  console.error(`[push-supabase-auth-config] ${err instanceof Error ? err.message : String(err)}${cause}`);
  process.exitCode = 1;
});
