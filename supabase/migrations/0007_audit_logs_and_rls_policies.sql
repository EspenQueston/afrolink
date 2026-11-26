-- =============================================================================
-- Migration 0007: Journal d'Audit Append-Only, Helpers RBAC & Politiques RLS
-- =============================================================================

CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role text NOT NULL,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id text NOT NULL,
  request_id text NOT NULL,
  ip_truncated text,
  before_redacted jsonb,
  after_redacted jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs FORCE ROW LEVEL SECURITY;

-- Append-only strict : aucune modification ni suppression sur audit_logs et credit_ledger
REVOKE UPDATE, DELETE, TRUNCATE ON public.audit_logs FROM PUBLIC, anon, authenticated;
REVOKE UPDATE, DELETE, TRUNCATE ON public.credit_ledger FROM PUBLIC, anon, authenticated;

-- Helpers RBAC sécurisés (SECURITY DEFINER + search_path verrouillé)
CREATE OR REPLACE FUNCTION public.has_staff_role(allowed_roles public.staff_role_key[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
      AND ur.role_key = ANY(allowed_roles)
      AND (ur.expires_at IS NULL OR ur.expires_at > now())
  );
$$;

CREATE OR REPLACE FUNCTION public.is_org_member(target_org_id uuid, allowed_roles text[] DEFAULT ARRAY['owner', 'manager', 'responder'])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members om
    WHERE om.organization_id = target_org_id
      AND om.user_id = auth.uid()
      AND om.status = 'active'
      AND om.member_role = ANY(allowed_roles)
  );
$$;

-- 1. Catalogue public en lecture (uniquement les entrées actives / publiées)
CREATE POLICY cities_public_read ON public.cities
  FOR SELECT TO anon, authenticated USING (is_active = true);

CREATE POLICY districts_public_read ON public.districts
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY categories_public_read ON public.categories
  FOR SELECT TO anon, authenticated USING (is_active = true);

CREATE POLICY category_translations_public_read ON public.category_translations
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY listings_public_or_staff_read ON public.listings
  FOR SELECT TO anon, authenticated
  USING (
    status = 'published'
    OR (organization_id IS NOT NULL AND public.is_org_member(organization_id))
    OR public.has_staff_role(ARRAY['editor', 'verifier', 'moderator', 'admin']::public.staff_role_key[])
  );

CREATE POLICY listing_translations_read ON public.listing_translations
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id = listing_translations.listing_id
        AND (
          l.status = 'published'
          OR (l.organization_id IS NOT NULL AND public.is_org_member(l.organization_id))
          OR public.has_staff_role(ARRAY['editor', 'verifier', 'moderator', 'admin']::public.staff_role_key[])
        )
    )
  );

CREATE POLICY listing_aliases_read ON public.listing_aliases
  FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.listings l WHERE l.id = listing_aliases.listing_id AND l.status = 'published'));

CREATE POLICY listing_contacts_public_read ON public.listing_contacts
  FOR SELECT TO anon, authenticated
  USING (
    (is_public = true AND EXISTS (SELECT 1 FROM public.listings l WHERE l.id = listing_contacts.listing_id AND l.status = 'published'))
    OR public.has_staff_role(ARRAY['verifier', 'admin']::public.staff_role_key[])
  );

CREATE POLICY listing_hours_public_read ON public.listing_hours
  FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.listings l WHERE l.id = listing_hours.listing_id AND l.status = 'published'));

CREATE POLICY listing_media_approved_read ON public.listing_media
  FOR SELECT TO anon, authenticated
  USING (
    moderation_status = 'approved'
    AND EXISTS (SELECT 1 FROM public.listings l WHERE l.id = listing_media.listing_id AND l.status = 'published')
  );

CREATE POLICY listing_attributes_public_read ON public.listing_attributes
  FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.listings l WHERE l.id = listing_attributes.listing_id AND l.status = 'published'));

CREATE POLICY listing_relations_public_read ON public.listing_relations
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY listing_metrics_partner_read ON public.listing_metrics_daily
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id = listing_metrics_daily.listing_id
        AND l.organization_id IS NOT NULL
        AND public.is_org_member(l.organization_id)
    )
    OR public.has_staff_role(ARRAY['sales', 'admin']::public.staff_role_key[])
  );

CREATE POLICY trust_signals_public_read ON public.trust_signals
  FOR SELECT TO anon, authenticated USING (true);

-- 2. Profils, Consentements & Données personnelles utilisateur
CREATE POLICY profiles_owner_select ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.has_staff_role(ARRAY['admin']::public.staff_role_key[]));

CREATE POLICY profiles_owner_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY user_consents_owner_read ON public.user_consents
  FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE POLICY user_consents_owner_insert ON public.user_consents
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

CREATE POLICY favorites_owner_all ON public.favorites
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY trips_owner_or_shared_read ON public.trips
  FOR SELECT TO anon, authenticated
  USING (user_id = auth.uid() OR is_public_readonly = true);

CREATE POLICY trips_owner_write ON public.trips
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY trip_items_owner_or_shared_read ON public.trip_items
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.trips t
      WHERE t.id = trip_items.trip_id
        AND (t.user_id = auth.uid() OR t.is_public_readonly = true)
    )
  );

CREATE POLICY trip_items_owner_write ON public.trip_items
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.trips t WHERE t.id = trip_items.trip_id AND t.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.trips t WHERE t.id = trip_items.trip_id AND t.user_id = auth.uid()));

-- 3. Organisations, Revendications & Documents de Vérification Privés
CREATE POLICY organizations_member_or_staff_read ON public.organizations
  FOR SELECT TO authenticated
  USING (
    status = 'active'
    OR public.is_org_member(id)
    OR public.has_staff_role(ARRAY['verifier', 'sales', 'admin']::public.staff_role_key[])
  );

CREATE POLICY org_members_self_or_org_read ON public.organization_members
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_org_member(organization_id, ARRAY['owner', 'manager']));

CREATE POLICY claims_claimant_or_verifier_read ON public.claims
  FOR SELECT TO authenticated
  USING (claimant_user_id = auth.uid() OR public.has_staff_role(ARRAY['verifier', 'admin']::public.staff_role_key[]));

CREATE POLICY claims_authenticated_insert ON public.claims
  FOR INSERT TO authenticated WITH CHECK (claimant_user_id = auth.uid());

CREATE POLICY verification_cases_member_or_verifier_read ON public.verification_cases
  FOR SELECT TO authenticated
  USING (
    public.is_org_member(organization_id, ARRAY['owner', 'manager'])
    OR public.has_staff_role(ARRAY['verifier', 'admin']::public.staff_role_key[])
  );

CREATE POLICY verification_checks_verifier_only ON public.verification_checks
  FOR SELECT TO authenticated
  USING (public.has_staff_role(ARRAY['verifier', 'admin']::public.staff_role_key[]));

-- CRITIQUE : seuls les vérificateurs habilités et admins lisent les métadonnées des documents KYB
CREATE POLICY verification_documents_verifier_only_select ON public.verification_documents
  FOR SELECT TO authenticated
  USING (public.has_staff_role(ARRAY['verifier', 'admin']::public.staff_role_key[]));

-- 4. Demandes Qualifiées, Portefeuilles & Registre de Crédits
CREATE POLICY service_requests_requester_or_accepted_partner_read ON public.service_requests
  FOR SELECT TO authenticated
  USING (
    requester_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.request_assignments ra
      WHERE ra.request_id = service_requests.id
        AND ra.status IN ('accepted', 'contacted', 'quoted', 'won', 'lost')
        AND public.is_org_member(ra.organization_id)
    )
    OR public.has_staff_role(ARRAY['sales', 'admin']::public.staff_role_key[])
  );

CREATE POLICY request_consents_requester_read ON public.request_consents
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.service_requests sr
      WHERE sr.id = request_consents.request_id AND sr.requester_id = auth.uid()
    )
    OR public.has_staff_role(ARRAY['sales', 'admin']::public.staff_role_key[])
  );

CREATE POLICY request_assignments_partner_or_requester_read ON public.request_assignments
  FOR SELECT TO authenticated
  USING (
    public.is_org_member(organization_id)
    OR EXISTS (
      SELECT 1 FROM public.service_requests sr
      WHERE sr.id = request_assignments.request_id AND sr.requester_id = auth.uid()
    )
    OR public.has_staff_role(ARRAY['sales', 'admin']::public.staff_role_key[])
  );

CREATE POLICY request_events_related_read ON public.request_events
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.service_requests sr
      WHERE sr.id = request_events.request_id AND sr.requester_id = auth.uid()
    )
    OR public.has_staff_role(ARRAY['sales', 'admin']::public.staff_role_key[])
  );

CREATE POLICY plans_public_read ON public.plans
  FOR SELECT TO anon, authenticated USING (is_active = true);

CREATE POLICY subscriptions_org_read ON public.subscriptions
  FOR SELECT TO authenticated
  USING (
    public.is_org_member(organization_id, ARRAY['owner', 'manager'])
    OR public.has_staff_role(ARRAY['sales', 'admin']::public.staff_role_key[])
  );

CREATE POLICY credit_wallets_org_read ON public.credit_wallets
  FOR SELECT TO authenticated
  USING (
    public.is_org_member(organization_id, ARRAY['owner', 'manager'])
    OR public.has_staff_role(ARRAY['sales', 'admin']::public.staff_role_key[])
  );

CREATE POLICY credit_ledger_org_read ON public.credit_ledger
  FOR SELECT TO authenticated
  USING (
    public.is_org_member(organization_id, ARRAY['owner', 'manager'])
    OR public.has_staff_role(ARRAY['sales', 'admin']::public.staff_role_key[])
  );

CREATE POLICY campaigns_org_read ON public.campaigns
  FOR SELECT TO authenticated
  USING (
    public.is_org_member(organization_id, ARRAY['owner', 'manager'])
    OR public.has_staff_role(ARRAY['sales', 'admin']::public.staff_role_key[])
  );

CREATE POLICY placements_public_active_read ON public.placements
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = placements.campaign_id AND c.status = 'active'
    )
  );

-- 5. Guides, Avis, Signalements, Notifications & Audit
CREATE POLICY guides_published_read ON public.guides
  FOR SELECT TO anon, authenticated
  USING (status = 'published' OR public.has_staff_role(ARRAY['editor', 'admin']::public.staff_role_key[]));

CREATE POLICY guide_translations_published_read ON public.guide_translations
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.guides g
      WHERE g.id = guide_translations.guide_id
        AND (g.status = 'published' OR public.has_staff_role(ARRAY['editor', 'admin']::public.staff_role_key[]))
    )
  );

CREATE POLICY reviews_published_read ON public.reviews
  FOR SELECT TO anon, authenticated
  USING (
    status = 'published'
    OR author_user_id = auth.uid()
    OR public.has_staff_role(ARRAY['moderator', 'admin']::public.staff_role_key[])
  );

CREATE POLICY reports_reporter_insert ON public.reports
  FOR INSERT TO authenticated WITH CHECK (reporter_user_id = auth.uid());

CREATE POLICY reports_moderator_read ON public.reports
  FOR SELECT TO authenticated
  USING (
    reporter_user_id = auth.uid()
    OR public.has_staff_role(ARRAY['moderator', 'admin']::public.staff_role_key[])
  );

CREATE POLICY moderation_actions_staff_read ON public.moderation_actions
  FOR SELECT TO authenticated
  USING (public.has_staff_role(ARRAY['moderator', 'admin']::public.staff_role_key[]));

CREATE POLICY notifications_recipient_only ON public.notifications
  FOR SELECT TO authenticated USING (recipient_user_id = auth.uid());

CREATE POLICY device_tokens_owner_all ON public.device_tokens
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY roles_staff_read ON public.roles
  FOR SELECT TO authenticated USING (public.has_staff_role(ARRAY['admin']::public.staff_role_key[]));

CREATE POLICY permissions_staff_read ON public.permissions
  FOR SELECT TO authenticated USING (public.has_staff_role(ARRAY['admin']::public.staff_role_key[]));

CREATE POLICY role_permissions_staff_read ON public.role_permissions
  FOR SELECT TO authenticated USING (public.has_staff_role(ARRAY['admin']::public.staff_role_key[]));

CREATE POLICY user_roles_self_or_admin_read ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_staff_role(ARRAY['admin']::public.staff_role_key[]));

CREATE POLICY audit_logs_admin_read_only ON public.audit_logs
  FOR SELECT TO authenticated
  USING (public.has_staff_role(ARRAY['admin']::public.staff_role_key[]));
