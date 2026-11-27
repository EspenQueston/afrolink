import { assertServerRuntime } from '@afrolink/config';

export interface SupabaseConnectionSummary {
  configured: boolean;
  projectUrl: string | null;
  projectRef: string | null;
  hasPublishableKey: boolean;
  hasServiceRoleKey: boolean;
  executionMode: 'memory' | 'postgres' | 'supabase';
}

export function getSupabaseConnectionSummary(): SupabaseConnectionSummary {
  const projectUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ||
    null;
  const projectRef = projectUrl
    ? /^https:\/\/([a-z0-9-]+)\.supabase\.co/i.exec(projectUrl)?.[1] ?? null
    : null;
  const hasPublishableKey = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  );
  const hasServiceRoleKey = Boolean(
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() &&
      !process.env.SUPABASE_SERVICE_ROLE_KEY.includes('replace-with')
  );
  const rawMode = (process.env.AFROLINK_DB_MODE ?? process.env.AFROLINK_DATABASE_MODE ?? 'memory')
    .trim()
    .toLowerCase();
  const executionMode: 'memory' | 'postgres' | 'supabase' =
    rawMode === 'postgres' ? 'postgres' : rawMode === 'supabase' ? 'supabase' : 'memory';

  return {
    configured: Boolean(projectUrl && hasPublishableKey),
    projectUrl,
    projectRef,
    hasPublishableKey,
    hasServiceRoleKey,
    executionMode
  };
}

export interface SupabasePublicCatalogProbe {
  reachable: boolean;
  projectRef: string | null;
  listingsCount: number;
  guidesCount: number;
  checkedAt: string;
  error?: string;
}

/**
 * Interroge l'API PostgREST publique Supabase (sous politiques RLS strictes, clé publishable/anon)
 * pour vérifier l'état en direct du catalogue publié sans jamais exposer la clé service_role.
 */
export async function probeSupabasePublicCatalog(): Promise<SupabasePublicCatalogProbe> {
  assertServerRuntime('@afrolink/database:probeSupabasePublicCatalog');
  const summary = getSupabaseConnectionSummary();
  const checkedAt = new Date().toISOString();

  if (!summary.configured || !summary.projectUrl) {
    return {
      reachable: false,
      projectRef: summary.projectRef,
      listingsCount: 0,
      guidesCount: 0,
      checkedAt,
      error: 'Supabase URL or publishable key not configured.'
    };
  }

  const apiKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    '';

  const headers: Record<string, string> = {
    apikey: apiKey,
    Accept: 'application/json'
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const [listingsRes, guidesRes] = await Promise.all([
      fetch(`${summary.projectUrl}/rest/v1/listings?select=id&status=eq.published`, {
        headers,
        signal: controller.signal
      }),
      fetch(`${summary.projectUrl}/rest/v1/guides?select=id&status=eq.published`, {
        headers,
        signal: controller.signal
      })
    ]);
    clearTimeout(timer);

    if (!listingsRes.ok || !guidesRes.ok) {
      return {
        reachable: false,
        projectRef: summary.projectRef,
        listingsCount: 0,
        guidesCount: 0,
        checkedAt,
        error: `HTTP ${listingsRes.status}/${guidesRes.status}`
      };
    }

    const listingsJson = (await listingsRes.json()) as unknown[];
    const guidesJson = (await guidesRes.json()) as unknown[];
    return {
      reachable: true,
      projectRef: summary.projectRef,
      listingsCount: Array.isArray(listingsJson) ? listingsJson.length : 0,
      guidesCount: Array.isArray(guidesJson) ? guidesJson.length : 0,
      checkedAt
    };
  } catch (err) {
    return {
      reachable: false,
      projectRef: summary.projectRef,
      listingsCount: 0,
      guidesCount: 0,
      checkedAt,
      error: err instanceof Error ? err.message : 'Network error'
    };
  }
}
