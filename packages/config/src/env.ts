import { z } from 'zod';

export const appEnvironmentSchema = z.enum(['local', 'development', 'staging', 'production']);
export type AppEnvironment = z.infer<typeof appEnvironmentSchema>;

export const mapProviderKeySchema = z.enum(['osm_dev', 'mapbox_cn', 'amap_gaode']);
export type MapProviderKey = z.infer<typeof mapProviderKeySchema>;

export const databaseModeSchema = z.enum(['postgres', 'memory']);
export type DatabaseMode = z.infer<typeof databaseModeSchema>;

export const authModeSchema = z.enum(['supabase', 'local']);
export type AuthMode = z.infer<typeof authModeSchema>;

export const storageModeSchema = z.enum(['supabase', 'local']);
export type StorageMode = z.infer<typeof storageModeSchema>;

export const notificationModeSchema = z.enum(['live', 'local']);
export type NotificationMode = z.infer<typeof notificationModeSchema>;

export const antivirusModeSchema = z.enum(['live', 'local']);
export type AntivirusMode = z.infer<typeof antivirusModeSchema>;

export const otpModeSchema = z.enum(['live', 'local']);
export type OtpMode = z.infer<typeof otpModeSchema>;

const PLACEHOLDER_FRAGMENTS = [
  'replace-with-',
  'public-anon-placeholder',
  'local-anon-key-placeholder',
  'local-dev-webhook-signing-secret'
] as const;

function hasPlaceholderFragment(value: string | undefined): boolean {
  if (!value) return false;
  const lower = value.toLowerCase();
  return PLACEHOLDER_FRAGMENTS.some((fragment) => lower.includes(fragment));
}

function decode32ByteKey(rawKey: string): Uint8Array | null {
  const trimmed = rawKey.trim();
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    const bytes = new Uint8Array(32);
    for (let i = 0; i < 32; i++) {
      bytes[i] = Number.parseInt(trimmed.slice(i * 2, i * 2 + 2), 16);
    }
    return bytes;
  }
  if (!/^[A-Za-z0-9+/_-]+=*$/.test(trimmed)) {
    return null;
  }
  try {
    const base64 = trimmed.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const decoded = atob(padded);
    if (decoded.length !== 32) {
      return null;
    }
    const bytes = new Uint8Array(32);
    for (let i = 0; i < 32; i++) {
      bytes[i] = decoded.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function isValid32ByteKeyFormat(rawKey: string): boolean {
  return decode32ByteKey(rawKey) !== null;
}

export const publicClientEnvSchema = z.object({
  AFROLINK_ENV: appEnvironmentSchema.default('local'),
  WEB_URL: z.string().url().default('http://localhost:3000'),
  ADMIN_URL: z.string().url().default('http://localhost:3001'),
  SUPABASE_URL: z.string().url().default('http://127.0.0.1:54321'),
  SUPABASE_ANON_KEY: z.string().min(10).default('local-anon-key-placeholder'),
  MAP_PROVIDER: mapProviderKeySchema.default('osm_dev'),
  DATA_RESIDENCY_REGION: z.string().min(2).default('ap-east-pending-pipl-review')
});

export type PublicClientEnv = z.infer<typeof publicClientEnvSchema>;

export const serverOnlyEnvSchema = publicClientEnvSchema
  .extend({
    AFROLINK_DATABASE_MODE: databaseModeSchema.default('memory'),
    AFROLINK_AUTH_MODE: authModeSchema.default('local'),
    AFROLINK_STORAGE_MODE: storageModeSchema.default('local'),
    AFROLINK_NOTIFICATION_MODE: notificationModeSchema.default('local'),
    AFROLINK_AV_MODE: antivirusModeSchema.default('local'),
    AFROLINK_OTP_MODE: otpModeSchema.default('local'),
    PRIVATE_DOC_SIGNED_URL_TTL_SECONDS: z.coerce.number().int().min(30).max(120).default(120),
    OTP_TTL_SECONDS: z.coerce.number().int().min(60).max(900).default(300),
    LOCAL_AUTH_SESSION_TTL_SECONDS: z.coerce.number().int().min(300).max(604800).default(3600),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(16).optional(),
    DATABASE_URL: z
      .string()
      .refine((val) => /^postgres(ql)?:\/\//i.test(val), {
        message: 'DATABASE_URL must start with postgres:// or postgresql://'
      })
      .optional(),
    ORG_REGISTRATION_ENCRYPTION_KEY: z
      .string()
      .min(32)
      .refine(isValid32ByteKeyFormat, {
        message: 'ORG_REGISTRATION_ENCRYPTION_KEY must be 64 hex chars or base64 for 32 bytes'
      })
      .default('0000000000000000000000000000000000000000000000000000000000000000'),
    WEBHOOK_SIGNING_SECRET: z
      .string()
      .min(16)
      .default('local-dev-webhook-signing-secret-do-not-use-in-prod'),
    RESEND_API_KEY: z.string().min(8).optional(),
    RESEND_FROM_EMAIL: z.string().min(3).optional(),
    AFROLINK_ADMIN_EMAIL: z.string().email().optional()
  })
  .superRefine((env, ctx) => {
    if (env.AFROLINK_DATABASE_MODE === 'postgres' && !env.DATABASE_URL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['DATABASE_URL'],
        message: 'DATABASE_URL is required when AFROLINK_DATABASE_MODE is "postgres".'
      });
    }

    if (
      (env.AFROLINK_AUTH_MODE === 'supabase' || env.AFROLINK_STORAGE_MODE === 'supabase') &&
      !env.SUPABASE_SERVICE_ROLE_KEY
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['SUPABASE_SERVICE_ROLE_KEY'],
        message:
          'SUPABASE_SERVICE_ROLE_KEY is required when AFROLINK_AUTH_MODE or AFROLINK_STORAGE_MODE is "supabase".'
      });
    }

    if (env.AFROLINK_ENV === 'production') {
      if (env.AFROLINK_DATABASE_MODE !== 'postgres') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['AFROLINK_DATABASE_MODE'],
          message: 'AFROLINK_DATABASE_MODE must be "postgres" in production.'
        });
      }
      if (env.AFROLINK_AUTH_MODE !== 'supabase') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['AFROLINK_AUTH_MODE'],
          message: 'AFROLINK_AUTH_MODE must be "supabase" in production.'
        });
      }
      if (env.AFROLINK_STORAGE_MODE !== 'supabase') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['AFROLINK_STORAGE_MODE'],
          message: 'AFROLINK_STORAGE_MODE must be "supabase" in production.'
        });
      }
      if (env.AFROLINK_NOTIFICATION_MODE !== 'live') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['AFROLINK_NOTIFICATION_MODE'],
          message: 'AFROLINK_NOTIFICATION_MODE must be "live" in production.'
        });
      }
      if (env.AFROLINK_AV_MODE !== 'live') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['AFROLINK_AV_MODE'],
          message: 'AFROLINK_AV_MODE must be "live" in production.'
        });
      }
      if (env.AFROLINK_OTP_MODE !== 'live') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['AFROLINK_OTP_MODE'],
          message: 'AFROLINK_OTP_MODE must be "live" in production.'
        });
      }
      if (!env.SUPABASE_URL.startsWith('https://')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['SUPABASE_URL'],
          message: 'SUPABASE_URL must use https:// in production.'
        });
      }
      if (hasPlaceholderFragment(env.SUPABASE_ANON_KEY)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['SUPABASE_ANON_KEY'],
          message: 'SUPABASE_ANON_KEY cannot use a placeholder value in production.'
        });
      }
      if (hasPlaceholderFragment(env.SUPABASE_SERVICE_ROLE_KEY)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['SUPABASE_SERVICE_ROLE_KEY'],
          message: 'SUPABASE_SERVICE_ROLE_KEY cannot use a placeholder value in production.'
        });
      }
      if (
        hasPlaceholderFragment(env.WEBHOOK_SIGNING_SECRET) ||
        env.WEBHOOK_SIGNING_SECRET.length < 32
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['WEBHOOK_SIGNING_SECRET'],
          message:
            'WEBHOOK_SIGNING_SECRET must be a non-placeholder secret of at least 32 characters in production.'
        });
      }
      const encryptionKeyBytes = decode32ByteKey(env.ORG_REGISTRATION_ENCRYPTION_KEY);
      if (!encryptionKeyBytes || encryptionKeyBytes.every((b) => b === 0)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['ORG_REGISTRATION_ENCRYPTION_KEY'],
          message: 'ORG_REGISTRATION_ENCRYPTION_KEY cannot be all zeros in production.'
        });
      }
    }
  });

export type ServerOnlyEnv = z.infer<typeof serverOnlyEnvSchema>;

function pickEnvValue(
  raw: Record<string, string | undefined>,
  keys: readonly string[]
): string | undefined {
  for (const key of keys) {
    const value = raw[key];
    if (value !== undefined && value.trim() !== '') {
      return value.trim();
    }
  }
  return undefined;
}

export function parsePublicClientEnv(
  raw: Record<string, string | undefined> = typeof process !== 'undefined' ? process.env : {}
): PublicClientEnv {
  return publicClientEnvSchema.parse({
    AFROLINK_ENV: pickEnvValue(raw, ['AFROLINK_ENV', 'NEXT_PUBLIC_AFROLINK_ENV']),
    WEB_URL: pickEnvValue(raw, ['WEB_URL', 'NEXT_PUBLIC_WEB_URL']),
    ADMIN_URL: pickEnvValue(raw, ['ADMIN_URL', 'NEXT_PUBLIC_ADMIN_URL']),
    SUPABASE_URL: pickEnvValue(raw, [
      'SUPABASE_URL',
      'NEXT_PUBLIC_SUPABASE_URL',
      'EXPO_PUBLIC_SUPABASE_URL'
    ]),
    SUPABASE_ANON_KEY: pickEnvValue(raw, [
      'SUPABASE_ANON_KEY',
      'NEXT_PUBLIC_SUPABASE_ANON_KEY',
      'EXPO_PUBLIC_SUPABASE_ANON_KEY'
    ]),
    MAP_PROVIDER: pickEnvValue(raw, [
      'MAP_PROVIDER',
      'NEXT_PUBLIC_MAP_PROVIDER',
      'EXPO_PUBLIC_MAP_PROVIDER'
    ]),
    DATA_RESIDENCY_REGION: pickEnvValue(raw, ['DATA_RESIDENCY_REGION'])
  });
}

export function loadServerEnv(
  rawEnv: Record<string, string | undefined> = typeof process !== 'undefined' ? process.env : {}
): ServerOnlyEnv {
  assertServerRuntime('@afrolink/config:loadServerEnv');

  const afrolinkEnv = pickEnvValue(rawEnv, ['AFROLINK_ENV', 'NEXT_PUBLIC_AFROLINK_ENV']);
  const databaseUrl = pickEnvValue(rawEnv, ['DATABASE_URL']);
  const explicitDbMode = pickEnvValue(rawEnv, ['AFROLINK_DATABASE_MODE']);

  const inferredDbMode =
    explicitDbMode ??
    (afrolinkEnv === 'production' && databaseUrl ? 'postgres' : undefined);

  return serverOnlyEnvSchema.parse({
    AFROLINK_ENV: afrolinkEnv,
    WEB_URL: pickEnvValue(rawEnv, ['WEB_URL', 'NEXT_PUBLIC_WEB_URL']),
    ADMIN_URL: pickEnvValue(rawEnv, ['ADMIN_URL', 'NEXT_PUBLIC_ADMIN_URL']),
    SUPABASE_URL: pickEnvValue(rawEnv, [
      'SUPABASE_URL',
      'NEXT_PUBLIC_SUPABASE_URL',
      'EXPO_PUBLIC_SUPABASE_URL'
    ]),
    SUPABASE_ANON_KEY: pickEnvValue(rawEnv, [
      'SUPABASE_ANON_KEY',
      'NEXT_PUBLIC_SUPABASE_ANON_KEY',
      'EXPO_PUBLIC_SUPABASE_ANON_KEY'
    ]),
    MAP_PROVIDER: pickEnvValue(rawEnv, [
      'MAP_PROVIDER',
      'NEXT_PUBLIC_MAP_PROVIDER',
      'EXPO_PUBLIC_MAP_PROVIDER'
    ]),
    DATA_RESIDENCY_REGION: pickEnvValue(rawEnv, ['DATA_RESIDENCY_REGION']),
    AFROLINK_DATABASE_MODE: inferredDbMode,
    AFROLINK_AUTH_MODE: pickEnvValue(rawEnv, ['AFROLINK_AUTH_MODE']),
    AFROLINK_STORAGE_MODE: pickEnvValue(rawEnv, ['AFROLINK_STORAGE_MODE']),
    AFROLINK_NOTIFICATION_MODE: pickEnvValue(rawEnv, ['AFROLINK_NOTIFICATION_MODE']),
    AFROLINK_AV_MODE: pickEnvValue(rawEnv, ['AFROLINK_AV_MODE']),
    AFROLINK_OTP_MODE: pickEnvValue(rawEnv, ['AFROLINK_OTP_MODE']),
    PRIVATE_DOC_SIGNED_URL_TTL_SECONDS: pickEnvValue(rawEnv, [
      'PRIVATE_DOC_SIGNED_URL_TTL_SECONDS'
    ]),
    OTP_TTL_SECONDS: pickEnvValue(rawEnv, ['OTP_TTL_SECONDS']),
    LOCAL_AUTH_SESSION_TTL_SECONDS: pickEnvValue(rawEnv, ['LOCAL_AUTH_SESSION_TTL_SECONDS']),
    SUPABASE_SERVICE_ROLE_KEY: pickEnvValue(rawEnv, ['SUPABASE_SERVICE_ROLE_KEY']),
    DATABASE_URL: databaseUrl,
    ORG_REGISTRATION_ENCRYPTION_KEY: pickEnvValue(rawEnv, ['ORG_REGISTRATION_ENCRYPTION_KEY']),
    WEBHOOK_SIGNING_SECRET: pickEnvValue(rawEnv, ['WEBHOOK_SIGNING_SECRET']),
    RESEND_API_KEY: pickEnvValue(rawEnv, ['RESEND_API_KEY']),
    RESEND_FROM_EMAIL: pickEnvValue(rawEnv, [
      'RESEND_FROM_EMAIL',
      'AFROLINK_FROM_EMAIL',
      'AFROLINK_EMAIL_FROM'
    ]),
    AFROLINK_ADMIN_EMAIL: pickEnvValue(rawEnv, [
      'AFROLINK_ADMIN_EMAIL',
      'ADMIN_NOTIFICATION_EMAIL'
    ])
  });
}

/**
 * Empêche l'exécution d'un module privilégié dans un environnement navigateur ou React Native.
 */
export function assertServerRuntime(moduleName: string): void {
  const g = globalThis as {
    window?: unknown;
    document?: unknown;
    navigator?: { product?: unknown };
  };
  const isBrowserLike =
    typeof g !== 'undefined' &&
    typeof g.window !== 'undefined' &&
    typeof g.document !== 'undefined';
  const isReactNative =
    typeof g !== 'undefined' &&
    typeof g.navigator === 'object' &&
    g.navigator !== null &&
    g.navigator.product === 'ReactNative';

  if (isBrowserLike || isReactNative) {
    throw new Error(
      `[SECURITY] Module privilégié "${moduleName}" importé dans un contexte client interdit.`
    );
  }
}
