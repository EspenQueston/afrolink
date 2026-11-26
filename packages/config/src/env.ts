import { z } from 'zod';

export const appEnvironmentSchema = z.enum(['local', 'development', 'staging', 'production']);
export const mapProviderKeySchema = z.enum(['osm_dev', 'mapbox_cn', 'amap_gaode']);

export const publicClientEnvSchema = z.object({
  AFROLINK_ENV: appEnvironmentSchema.default('local'),
  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(10),
  MAP_PROVIDER: mapProviderKeySchema.default('osm_dev')
});

export const serverOnlyEnvSchema = publicClientEnvSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(16),
  DATABASE_URL: z.string().startsWith('postgres'),
  ORG_REGISTRATION_ENCRYPTION_KEY: z.string().min(32),
  WEBHOOK_SIGNING_SECRET: z.string().min(16)
});

export type PublicClientEnv = z.infer<typeof publicClientEnvSchema>;
export type ServerOnlyEnv = z.infer<typeof serverOnlyEnvSchema>;

/**
 * Empêche l'exécution d'un module privilégié dans un environnement navigateur ou React Native.
 */
export function assertServerRuntime(moduleName: string): void {
  const isBrowserLike =
    typeof globalThis !== 'undefined' &&
    'window' in globalThis &&
    typeof (globalThis as { document?: unknown }).document !== 'undefined';

  if (isBrowserLike) {
    throw new Error(
      `[SECURITY] Module privilégié "${moduleName}" importé dans un contexte client interdit.`
    );
  }
}
