/**
 * Deterministic local test environment defaults for E2E suite.
 * Uses nullish-coalescing assignment (`??=`) so CI / Live HTTP overrides remain intact.
 *
 * NOTE: `appEnvironmentSchema` in `@afrolink/config` accepts
 * 'local' | 'development' | 'staging' | 'production' (NOT 'test').
 */
process.env.AFROLINK_ENV ??= 'local';
process.env.AFROLINK_DATABASE_MODE ??= 'memory';
process.env.AFROLINK_AUTH_MODE ??= 'local';
process.env.AFROLINK_RATE_LIMIT ??= 'off';
process.env.WEBHOOK_SIGNING_SECRET ??= 'e2e-local-webhook-hmac-secret-2026';
process.env.ORG_REGISTRATION_ENCRYPTION_KEY ??=
  '0000000000000000000000000000000000000000000000000000000000000000';
process.env.SUPABASE_URL ??= 'http://127.0.0.1:54321';
process.env.SUPABASE_ANON_KEY ??= 'e2e-local-anon-key-0000';
process.env.SUPABASE_SERVICE_ROLE_KEY ??= 'e2e-local-service-role-key-0000';
process.env.DATABASE_URL ??= 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
process.env.NEXT_PUBLIC_WEB_URL ??= 'http://localhost:3000';
process.env.NEXT_PUBLIC_ADMIN_URL ??= 'http://localhost:3001';
process.env.NEXT_PUBLIC_MAP_PROVIDER ??= 'osm_dev';
