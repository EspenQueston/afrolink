import { createClient, type SupportedStorage } from '@supabase/supabase-js';
import type { StaffRoleKey } from '@afrolink/schemas';

export type { SupportedStorage };

export type StaffPermission =
  | 'catalog:write'
  | 'guides:publish'
  | 'verification:review'
  | 'verification:read_private_docs'
  | 'moderation:act'
  | 'sales:manage_pipeline'
  | 'sales:manage_credits'
  | 'admin:manage_roles'
  | 'admin:read_audit_logs'
  | 'admin:configure_pricing';

/**
 * Matrice Rôles / Permissions conforme à la Section 4 du cahier des charges :
 * - Vérificateur : ne modifie ni les prix ni les permissions admin.
 * - Commercial : gère offres/crédits/campagnes mais n'accède pas aux documents KYB privés.
 * - Administrateur : requiert une session MFA forte (AAL2) pour toute action sensible.
 */
export const ROLE_PERMISSION_MATRIX: Record<StaffRoleKey, readonly StaffPermission[]> = {
  editor: ['catalog:write', 'guides:publish'],
  verifier: ['verification:review', 'verification:read_private_docs'],
  moderator: ['moderation:act'],
  sales: ['sales:manage_pipeline', 'sales:manage_credits'],
  admin: [
    'catalog:write',
    'guides:publish',
    'verification:review',
    'verification:read_private_docs',
    'moderation:act',
    'sales:manage_pipeline',
    'sales:manage_credits',
    'admin:manage_roles',
    'admin:read_audit_logs',
    'admin:configure_pricing'
  ]
};

export type AuthenticatorAssuranceLevel = 'aal1' | 'aal2';

export interface AuthenticatedActor {
  userId: string;
  roles: readonly StaffRoleKey[];
  aal: AuthenticatorAssuranceLevel;
  isBlocked?: boolean;
}

const MFA_REQUIRED_PERMISSIONS = new Set<StaffPermission>([
  'admin:manage_roles',
  'admin:read_audit_logs',
  'admin:configure_pricing',
  'verification:read_private_docs',
  'sales:manage_credits'
]);

export function hasStaffPermission(
  actor: AuthenticatedActor | null | undefined,
  permission: StaffPermission
): boolean {
  if (!actor || actor.isBlocked) {
    return false;
  }
  const grantedByRole = actor.roles.some((role) =>
    ROLE_PERMISSION_MATRIX[role].includes(permission)
  );
  if (!grantedByRole) {
    return false;
  }
  if (MFA_REQUIRED_PERMISSIONS.has(permission) && actor.aal !== 'aal2') {
    return false;
  }
  return true;
}

export function assertStaffPermission(
  actor: AuthenticatedActor | null | undefined,
  permission: StaffPermission
): void {
  if (!hasStaffPermission(actor, permission)) {
    throw new Error(
      `[FORBIDDEN] Actor lacks permission "${permission}" or required MFA assurance level (aal2).`
    );
  }
}

/**
 * Crée un client Supabase public sécurisé (clé anon uniquement, RLS obligatoire).
 */
export function createPublicSupabaseClient(params: {
  supabaseUrl: string;
  supabaseAnonKey: string;
  storage?: SupportedStorage;
  detectSessionInUrl?: boolean;
}) {
  return createClient(params.supabaseUrl, params.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: params.detectSessionInUrl ?? true,
      storage: params.storage
    }
  });
}
