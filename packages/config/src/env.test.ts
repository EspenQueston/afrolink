import { describe, expect, it } from 'vitest';
import {
  assertServerRuntime,
  loadServerEnv,
  parsePublicClientEnv,
  serverOnlyEnvSchema
} from './env';

describe('@afrolink/config env validation', () => {
  it('parses public client env with NEXT_PUBLIC_ / EXPO_PUBLIC_ fallbacks and safe defaults', () => {
    const parsed = parsePublicClientEnv({
      NEXT_PUBLIC_WEB_URL: 'https://web.example.com',
      NEXT_PUBLIC_ADMIN_URL: 'https://admin.example.com',
      EXPO_PUBLIC_SUPABASE_URL: 'https://demo.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-key-valid-123',
      EXPO_PUBLIC_MAP_PROVIDER: 'amap_gaode'
    });

    expect(parsed.AFROLINK_ENV).toBe('local');
    expect(parsed.WEB_URL).toBe('https://web.example.com');
    expect(parsed.ADMIN_URL).toBe('https://admin.example.com');
    expect(parsed.SUPABASE_URL).toBe('https://demo.supabase.co');
    expect(parsed.MAP_PROVIDER).toBe('amap_gaode');
  });

  it('loads safe local defaults for server env without remote credentials', () => {
    const env = loadServerEnv({});
    expect(env.AFROLINK_ENV).toBe('local');
    expect(env.AFROLINK_DATABASE_MODE).toBe('memory');
    expect(env.AFROLINK_AUTH_MODE).toBe('local');
    expect(env.AFROLINK_STORAGE_MODE).toBe('local');
    expect(env.AFROLINK_NOTIFICATION_MODE).toBe('local');
    expect(env.AFROLINK_AV_MODE).toBe('local');
    expect(env.AFROLINK_OTP_MODE).toBe('local');
    expect(env.PRIVATE_DOC_SIGNED_URL_TTL_SECONDS).toBe(120);
    expect(env.OTP_TTL_SECONDS).toBe(300);
    expect(env.LOCAL_AUTH_SESSION_TTL_SECONDS).toBe(3600);
  });

  it('caps PRIVATE_DOC_SIGNED_URL_TTL_SECONDS at 120 seconds', () => {
    expect(() =>
      loadServerEnv({ PRIVATE_DOC_SIGNED_URL_TTL_SECONDS: '121' })
    ).toThrow();
    expect(() =>
      loadServerEnv({ PRIVATE_DOC_SIGNED_URL_TTL_SECONDS: '29' })
    ).toThrow();
    expect(loadServerEnv({ PRIVATE_DOC_SIGNED_URL_TTL_SECONDS: '90' }).PRIVATE_DOC_SIGNED_URL_TTL_SECONDS).toBe(90);
  });

  it('requires DATABASE_URL in postgres mode and SUPABASE_SERVICE_ROLE_KEY in supabase auth/storage mode', () => {
    expect(() => loadServerEnv({ AFROLINK_DATABASE_MODE: 'postgres' })).toThrow(/DATABASE_URL/);
    expect(() => loadServerEnv({ AFROLINK_AUTH_MODE: 'supabase' })).toThrow(/SUPABASE_SERVICE_ROLE_KEY/);
    expect(() => loadServerEnv({ AFROLINK_STORAGE_MODE: 'supabase' })).toThrow(/SUPABASE_SERVICE_ROLE_KEY/);
  });

  it('enforces strict production superRefine rules and rejects placeholder or weak secrets', () => {
    const validProdRaw = {
      AFROLINK_ENV: 'production',
      WEB_URL: 'https://afrolink.example.com',
      ADMIN_URL: 'https://admin.afrolink.example.com',
      SUPABASE_URL: 'https://prod-project.supabase.co',
      SUPABASE_ANON_KEY: 'prod-real-anon-key-9876543210',
      SUPABASE_SERVICE_ROLE_KEY: 'prod-real-service-role-key-9876543210',
      DATABASE_URL: 'postgresql://user:pass@db.example.com:5432/postgres',
      ORG_REGISTRATION_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      WEBHOOK_SIGNING_SECRET: 'prod-strong-webhook-signing-secret-32chars',
      AFROLINK_DATABASE_MODE: 'postgres',
      AFROLINK_AUTH_MODE: 'supabase',
      AFROLINK_STORAGE_MODE: 'supabase',
      AFROLINK_NOTIFICATION_MODE: 'live',
      AFROLINK_AV_MODE: 'live',
      AFROLINK_OTP_MODE: 'live'
    };

    expect(loadServerEnv(validProdRaw).AFROLINK_ENV).toBe('production');

    // Rejects all-zero encryption key in production (hex, base64, and base64url)
    expect(() =>
      serverOnlyEnvSchema.parse({
        ...validProdRaw,
        ORG_REGISTRATION_ENCRYPTION_KEY: '0'.repeat(64)
      })
    ).toThrow(/ORG_REGISTRATION_ENCRYPTION_KEY/);

    expect(() =>
      serverOnlyEnvSchema.parse({
        ...validProdRaw,
        ORG_REGISTRATION_ENCRYPTION_KEY: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
      })
    ).toThrow(/ORG_REGISTRATION_ENCRYPTION_KEY/);

    expect(() =>
      serverOnlyEnvSchema.parse({
        ...validProdRaw,
        ORG_REGISTRATION_ENCRYPTION_KEY: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'
      })
    ).toThrow(/ORG_REGISTRATION_ENCRYPTION_KEY/);

    // Rejects placeholder anon key in production
    expect(() =>
      serverOnlyEnvSchema.parse({
        ...validProdRaw,
        SUPABASE_ANON_KEY: 'replace-with-prod-anon-key'
      })
    ).toThrow(/SUPABASE_ANON_KEY/);

    // Rejects local mode in production
    expect(() =>
      serverOnlyEnvSchema.parse({
        ...validProdRaw,
        AFROLINK_OTP_MODE: 'local'
      })
    ).toThrow(/AFROLINK_OTP_MODE/);

    // Rejects non-https Supabase URL in production
    expect(() =>
      serverOnlyEnvSchema.parse({
        ...validProdRaw,
        SUPABASE_URL: 'http://prod-project.supabase.co'
      })
    ).toThrow(/SUPABASE_URL/);
  });

  it('rejects browser-like and React Native globalThis in assertServerRuntime', () => {
    const g = globalThis as Record<string, unknown>;
    const hadWindow = 'window' in g;
    const prevWindow = g.window;
    const prevDocument = g.document;
    const prevNavigatorDesc = Object.getOwnPropertyDescriptor(g, 'navigator');
    try {
      g.window = {};
      g.document = {};
      expect(() => assertServerRuntime('test-module')).toThrow(/SECURITY/);

      delete g.window;
      delete g.document;
      Object.defineProperty(g, 'navigator', {
        value: { product: 'ReactNative' },
        configurable: true
      });
      expect(() => assertServerRuntime('test-module')).toThrow(/SECURITY/);
    } finally {
      if (hadWindow) {
        g.window = prevWindow;
      } else {
        delete g.window;
      }
      if (prevDocument === undefined) {
        delete g.document;
      } else {
        g.document = prevDocument;
      }
      if (prevNavigatorDesc === undefined) {
        delete g.navigator;
      } else {
        Object.defineProperty(g, 'navigator', prevNavigatorDesc);
      }
    }
  });
});
