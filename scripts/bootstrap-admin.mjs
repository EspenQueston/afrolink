#!/usr/bin/env node
/**
 * Out-of-band Back-Office Admin Bootstrap CLI (infrastructure-only).
 *
 * Never expose a public /admin/setup or /admin/sign-up web page, and never
 * hardcode admin credentials in Git. Use this CLI (or its --sql-only output
 * inside Supabase SQL Editor) to grant the first `admin` role in
 * `public.user_roles` and write an immutable `public.audit_logs` record.
 *
 * Usage:
 *   pnpm admin:bootstrap -- --email founder@afrolink.com --sql-only
 *   pnpm admin:bootstrap -- --email founder@afrolink.com
 *   pnpm admin:bootstrap -- --user-id <uuid> --allow-additional
 */
import crypto from 'node:crypto';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseArgs(argv) {
  const opts = {
    email: null,
    userId: null,
    allowAdditional: false,
    sqlOnly: false,
    help: false
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--email') opts.email = argv[++i] ?? null;
    else if (arg === '--user-id') opts.userId = argv[++i] ?? null;
    else if (arg === '--allow-additional') opts.allowAdditional = true;
    else if (arg === '--sql-only') opts.sqlOnly = true;
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--') continue;
    else {
      console.error(`Unknown argument: ${arg}`);
      process.exit(2);
    }
  }
  return opts;
}

function sqlLiteral(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function renderBootstrapSql({ email, userId, allowAdditional }) {
  const reqId = `bootstrap-${crypto.randomUUID()}`;
  const lookup = userId
    ? `SELECT id, email FROM auth.users WHERE id = ${sqlLiteral(userId)}::uuid`
    : `SELECT id, email FROM auth.users WHERE lower(email) = lower(${sqlLiteral(email)})`;

  return `-- AfroLink Out-of-Band Admin Bootstrap (run inside Supabase SQL Editor)
-- Request ID: ${reqId}
BEGIN;

DO $$
DECLARE
  v_user_id uuid;
  v_email text;
  v_existing_admins integer;
BEGIN
  ${lookup} INTO v_user_id, v_email;
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'User not found in auth.users. Create the account first via sign-up or Supabase Auth.';
  END IF;

  SELECT count(*) INTO v_existing_admins
  FROM public.user_roles ur
  JOIN public.profiles p ON p.id = ur.user_id
  WHERE ur.role_key = 'admin'::public.staff_role_key
    AND (ur.expires_at IS NULL OR ur.expires_at > now())
    AND p.is_blocked = false
    AND p.deletion_requested_at IS NULL;

  IF v_existing_admins > 0 AND ${allowAdditional ? 'false' : 'true'} THEN
    RAISE EXCEPTION 'An active admin already exists (%). Re-run with --allow-additional to add a break-glass admin.', v_existing_admins;
  END IF;

  INSERT INTO public.user_roles (user_id, role_key, granted_by, expires_at)
  VALUES (v_user_id, 'admin'::public.staff_role_key, v_user_id, NULL)
  ON CONFLICT (user_id, role_key) DO UPDATE SET expires_at = NULL;

  INSERT INTO public.audit_logs (
    actor_id,
    actor_role,
    action,
    resource_type,
    resource_id,
    request_id,
    after_redacted
  ) VALUES (
    v_user_id,
    'system_bootstrap',
    'rbac.bootstrap_admin',
    'user_role',
    v_user_id::text,
    ${sqlLiteral(reqId)},
    jsonb_build_object('roleKey', 'admin', 'allowAdditional', ${allowAdditional ? 'true' : 'false'})
  );

  RAISE NOTICE 'Admin role granted to % (%). Mandatory TOTP enrollment (aal2) will trigger on first Back-Office login.', v_email, v_user_id;
END
$$;

COMMIT;
`;
}

async function runSupabaseApiBootstrap({ email, userId, allowAdditional }) {
  const url = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
  if (!url || !serviceKey) {
    console.error(
      'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.\n' +
        'Tip: re-run with --sql-only to print a ready-to-run SQL block for Supabase SQL Editor.'
    );
    process.exit(1);
  }

  const headers = {
    Authorization: `Bearer ${serviceKey}`,
    apikey: serviceKey,
    'Content-Type': 'application/json'
  };

  let resolvedUserId = userId;
  if (!resolvedUserId) {
    const listRes = await fetch(`${url}/auth/v1/admin/users?page=1&per_page=200`, { headers });
    if (!listRes.ok) {
      throw new Error(`Failed to query auth.users (HTTP ${listRes.status})`);
    }
    const payload = await listRes.json();
    const users = Array.isArray(payload?.users) ? payload.users : [];
    const match = users.find((u) => (u.email ?? '').toLowerCase() === email.toLowerCase());
    if (!match) {
      throw new Error(`No account found in auth.users for ${email}. Create the account first.`);
    }
    resolvedUserId = match.id;
  }

  if (!allowAdditional) {
    const checkRes = await fetch(
      `${url}/rest/v1/user_roles?role_key=eq.admin&select=user_id,expires_at`,
      { headers }
    );
    if (!checkRes.ok) throw new Error(`Failed to check existing admins (HTTP ${checkRes.status})`);
    const rows = await checkRes.json();
    const nowIso = new Date().toISOString();
    const activeAdmins = rows.filter((r) => !r.expires_at || r.expires_at > nowIso);
    if (activeAdmins.length > 0 && !activeAdmins.some((r) => r.user_id === resolvedUserId)) {
      throw new Error(
        `Refusing bootstrap: ${activeAdmins.length} active admin(s) already exist. Pass --allow-additional to add a break-glass admin.`
      );
    }
  }

  const roleRes = await fetch(`${url}/rest/v1/user_roles`, {
    method: 'POST',
    headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify({
      user_id: resolvedUserId,
      role_key: 'admin',
      granted_by: resolvedUserId,
      expires_at: null
    })
  });
  if (!roleRes.ok) {
    throw new Error(`Failed to insert public.user_roles (HTTP ${roleRes.status}): ${await roleRes.text()}`);
  }

  const reqId = `bootstrap-${crypto.randomUUID()}`;
  const auditRes = await fetch(`${url}/rest/v1/audit_logs`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      actor_id: resolvedUserId,
      actor_role: 'system_bootstrap',
      action: 'rbac.bootstrap_admin',
      resource_type: 'user_role',
      resource_id: resolvedUserId,
      request_id: reqId,
      after_redacted: { roleKey: 'admin', allowAdditional }
    })
  });
  if (!auditRes.ok) {
    throw new Error(`Role granted but audit_logs insert failed (HTTP ${auditRes.status}): ${await auditRes.text()}`);
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        userId: resolvedUserId,
        roleKey: 'admin',
        auditRequestId: reqId,
        nextStep: 'Sign in at Back-Office /auth/sign-in and scan the mandatory TOTP QR code (aal2).'
      },
      null,
      2
    )
  );
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || (!opts.email && !opts.userId)) {
    console.log(
      [
        'AfroLink Out-of-Band Admin Bootstrap CLI',
        '',
        'Usage:',
        '  pnpm admin:bootstrap -- --email founder@afrolink.com --sql-only',
        '  pnpm admin:bootstrap -- --email founder@afrolink.com',
        '  pnpm admin:bootstrap -- --user-id <uuid> --allow-additional'
      ].join('\n')
    );
    process.exit(opts.help ? 0 : 2);
  }
  if (opts.email && !EMAIL_RE.test(opts.email)) {
    console.error('Invalid --email format.');
    process.exit(2);
  }
  if (opts.userId && !UUID_RE.test(opts.userId)) {
    console.error('Invalid --user-id UUID format.');
    process.exit(2);
  }

  if (opts.sqlOnly) {
    console.log(renderBootstrapSql(opts));
    return;
  }

  await runSupabaseApiBootstrap(opts);
}

main().catch((err) => {
  console.error(`[bootstrap-admin] ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
