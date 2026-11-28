-- =============================================================================
-- Tests pgTAP d'Autorisation Row Level Security, RPCs & Monétisation (Phase 2)
-- Exécution : supabase test db
-- =============================================================================

BEGIN;
SELECT plan(90);

-- =============================================================================
-- 1. Baseline RLS sur toutes les tables public.*
-- =============================================================================
SELECT is(
  (SELECT count(*)::int FROM pg_tables WHERE schemaname = 'public' AND rowsecurity = false),
  0,
  'Toutes les tables public.* doivent avoir ENABLE ROW LEVEL SECURITY activé'
);

-- =============================================================================
-- 2. Jeux d'essai isolés dans la transaction (auto-suffisants)
-- =============================================================================
INSERT INTO public.roles (role_key, label, description) VALUES
  ('verifier', 'Vérificateur', 'KYB'),
  ('moderator', 'Modérateur', 'Modération'),
  ('sales', 'Commercial', 'Pipeline & crédits'),
  ('editor', 'Éditeur', 'Contenu'),
  ('admin', 'Admin', 'Administration')
ON CONFLICT (role_key) DO NOTHING;

INSERT INTO public.cities (code, name_fr, name_en, name_zh, center_location) VALUES
  ('guangzhou', 'Guangzhou', 'Guangzhou', '广州市', extensions.ST_GeogFromText('SRID=4326;POINT(113.2644 23.1291)'))
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.districts (id, city_code, slug, name_fr, name_en, name_zh) VALUES
  ('11111111-1111-4111-8111-111111111101', 'guangzhou', 'yuexiu-xiaobei', 'Yuexiu', 'Yuexiu', '越秀区')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.categories (id, slug, icon_key, sort_order) VALUES
  ('22222222-2222-4222-8222-222222222202', 'freight', 'ship', 2)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO auth.users (id, email) VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'alice-buyer@example.com'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'bob-other@example.com'),
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc3', 'partner-rep@example.com'),
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc4', 'partner-b-rep@example.com'),
  ('dddddddd-0000-4000-8000-000000000001', 'staff-verifier@example.com'),
  ('dddddddd-0000-4000-8000-000000000002', 'staff-moderator@example.com'),
  ('dddddddd-0000-4000-8000-000000000003', 'staff-sales@example.com'),
  ('dddddddd-0000-4000-8000-000000000004', 'staff-editor@example.com'),
  ('dddddddd-0000-4000-8000-000000000005', 'staff-admin@example.com');

-- Compatible avec le trigger handle_new_user() sur auth.users
INSERT INTO public.profiles (id, display_name, preferred_locale) VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Alice Acheteuse', 'fr'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'Bob Autre', 'fr'),
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc3', 'Rep Partenaire A', 'en'),
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc4', 'Rep Partenaire B', 'en'),
  ('dddddddd-0000-4000-8000-000000000001', 'Staff Verifier', 'fr'),
  ('dddddddd-0000-4000-8000-000000000002', 'Staff Moderator', 'fr'),
  ('dddddddd-0000-4000-8000-000000000003', 'Staff Sales', 'fr'),
  ('dddddddd-0000-4000-8000-000000000004', 'Staff Editor', 'fr'),
  ('dddddddd-0000-4000-8000-000000000005', 'Staff Admin', 'fr')
ON CONFLICT (id) DO UPDATE
  SET display_name = EXCLUDED.display_name,
      preferred_locale = EXCLUDED.preferred_locale;

INSERT INTO public.user_roles (user_id, role_key) VALUES
  ('dddddddd-0000-4000-8000-000000000001', 'verifier'),
  ('dddddddd-0000-4000-8000-000000000002', 'moderator'),
  ('dddddddd-0000-4000-8000-000000000003', 'sales'),
  ('dddddddd-0000-4000-8000-000000000004', 'editor'),
  ('dddddddd-0000-4000-8000-000000000005', 'admin');

INSERT INTO public.organizations (
  id, legal_name, display_name, org_type, registration_no_encrypted, trust_status, status
) VALUES
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd4', 'Guangzhou Sahel Cargo Co., Ltd.', 'Sahel Cargo Test A', 'freight', 'v1.enc.secret-reg-a', 'location_checked', 'active'),
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd5', 'Guangzhou Kora Freight Co., Ltd.', 'Kora Freight Test B', 'freight', 'v1.enc.secret-reg-b', 'identity_checked', 'active'),
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd6', 'Guangzhou Horizon Logistics Co., Ltd.', 'Horizon Test C', 'freight', 'v1.enc.secret-reg-c', 'identity_checked', 'active');

INSERT INTO public.organization_members (organization_id, user_id, member_role, status) VALUES
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd4', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3', 'owner', 'active'),
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd5', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc4', 'owner', 'active');

INSERT INTO public.credit_wallets (organization_id, balance) VALUES
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd4', 20),
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd5', 5);

INSERT INTO public.credit_ledger (organization_id, delta, entry_reason, idempotency_key) VALUES
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd4', 20, 'initial_grant', 'test-seed-org-a-20'),
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd5', 5, 'initial_grant', 'test-seed-org-b-05');

INSERT INTO public.listings (
  id, organization_id, primary_category_id, slug, official_name, status, trust_status,
  city_code, district_id, address_zh, location
) VALUES
  (
    '33333333-3333-4333-8333-333333339901',
    'dddddddd-dddd-4ddd-8ddd-ddddddddddd4',
    (SELECT id FROM public.categories WHERE slug = 'freight' LIMIT 1),
    'pgtap-test-published-listing',
    'Test Published Cargo Co.',
    'published',
    'location_checked',
    'guangzhou',
    (SELECT id FROM public.districts WHERE city_code = 'guangzhou' LIMIT 1),
    '广州市越秀区测试路1号',
    extensions.ST_GeogFromText('SRID=4326;POINT(113.2700 23.1400)')
  ),
  (
    '33333333-3333-4333-8333-333333339902',
    'dddddddd-dddd-4ddd-8ddd-ddddddddddd5',
    (SELECT id FROM public.categories WHERE slug = 'freight' LIMIT 1),
    'pgtap-test-draft-listing',
    'Test Draft Cargo Co.',
    'draft',
    'claimed',
    'guangzhou',
    (SELECT id FROM public.districts WHERE city_code = 'guangzhou' LIMIT 1),
    '广州市越秀区测试路2号',
    extensions.ST_GeogFromText('SRID=4326;POINT(113.2710 23.1410)')
  );

-- Sponsoring fixtures: one active and one draft campaign, each with a placement
INSERT INTO public.campaigns (id, organization_id, name, starts_at, ends_at, budget_usd, status) VALUES
  ('5a5a5a5a-5a5a-45a5-85a5-5a5a5a5a0001', 'dddddddd-dddd-4ddd-8ddd-ddddddddddd4', 'pgTAP active campaign', now() - interval '1 day', now() + interval '30 days', 900.00, 'active'),
  ('5a5a5a5a-5a5a-45a5-85a5-5a5a5a5a0002', 'dddddddd-dddd-4ddd-8ddd-ddddddddddd4', 'pgTAP draft campaign', now() - interval '1 day', now() + interval '30 days', 100.00, 'draft');

INSERT INTO public.placements (id, campaign_id, listing_id, slot_key, target_city_code) VALUES
  ('5b5b5b5b-5b5b-45b5-85b5-5b5b5b5b0001', '5a5a5a5a-5a5a-45a5-85a5-5a5a5a5a0001', '33333333-3333-4333-8333-333333339901', 'category_top_sponsored', 'guangzhou'),
  ('5b5b5b5b-5b5b-45b5-85b5-5b5b5b5b0002', '5a5a5a5a-5a5a-45a5-85a5-5a5a5a5a0002', '33333333-3333-4333-8333-333333339901', 'city_spotlight', 'guangzhou');

INSERT INTO public.verification_cases (id, organization_id, target_trust_level, status) VALUES
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee5', 'dddddddd-dddd-4ddd-8ddd-ddddddddddd4', 'location_checked', 'open');

INSERT INTO public.verification_documents (
  id, case_id, uploaded_by, private_storage_path, document_type, mime_type, byte_size, retention_until
) VALUES (
  'ffffffff-ffff-4fff-8fff-fffffffffff6',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee5',
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc3',
  'dddddddd-dddd-4ddd-8ddd-ddddddddddd4/eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee5/license.pdf',
  'business_license',
  'application/pdf',
  204800,
  now() + interval '1 year'
);

INSERT INTO public.trips (id, user_id, title, share_token, is_public_readonly) VALUES
  ('77777777-7777-4777-8777-777777770001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Mission Guangzhou Octobre', 'tok-alice-public-01', true),
  ('77777777-7777-4777-8777-777777770002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Mission Privée Brouillon', 'tok-alice-private-02', false);

INSERT INTO public.trip_items (id, trip_id, listing_id, sort_order, private_note) VALUES
  ('77777777-7777-4777-8777-777777770101', '77777777-7777-4777-8777-777777770001', '33333333-3333-4333-8333-333333339901', 1, 'Budget plafond confidentiel 8500 USD');

INSERT INTO public.service_requests (
  id, reference_code, requester_id, request_type, city_code, target_date_start,
  summary_need, contact_verified_at, status
) VALUES
  (
    '99999999-9999-4999-8999-999999999997',
    'AFL-2026-TEST01',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    'freight',
    'guangzhou',
    current_date + 7,
    'Groupage maritime 15 CBM vers Dakar',
    now(),
    'matched'
  ),
  (
    '99999999-9999-4999-8999-999999999998',
    'AFL-2026-TEST02',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    'freight',
    'guangzhou',
    current_date + 10,
    'Fret aérien 120 kg vers Abidjan (coût zéro)',
    now(),
    'matched'
  ),
  (
    '99999999-9999-4999-8999-999999999999',
    'AFL-2026-TEST03',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    'freight',
    'guangzhou',
    current_date + 14,
    'Demande sans vérification contact',
    NULL,
    'draft'
  );

INSERT INTO public.request_consents (request_id, max_recipients, policy_version, consent_text_hash) VALUES
  ('99999999-9999-4999-8999-999999999997', 2, '2026.11', repeat('a', 64)),
  ('99999999-9999-4999-8999-999999999998', 2, '2026.11', repeat('b', 64));

INSERT INTO public.request_assignments (
  id, request_id, organization_id, credit_cost, status, expires_at
) VALUES
  (
    '88888888-8888-4888-8888-888888888888',
    '99999999-9999-4999-8999-999999999997',
    'dddddddd-dddd-4ddd-8ddd-ddddddddddd4',
    12,
    'offered',
    now() + interval '24 hours'
  ),
  (
    '88888888-8888-4888-8888-888888888889',
    '99999999-9999-4999-8999-999999999997',
    'dddddddd-dddd-4ddd-8ddd-ddddddddddd5',
    12,
    'offered',
    now() + interval '24 hours'
  ),
  (
    '88888888-8888-4888-8888-888888888890',
    '99999999-9999-4999-8999-999999999998',
    'dddddddd-dddd-4ddd-8ddd-ddddddddddd4',
    0,
    'offered',
    now() + interval '24 hours'
  );

INSERT INTO public.request_events (request_id, actor_id, from_status, to_status, note) VALUES
  ('99999999-9999-4999-8999-999999999997', 'dddddddd-0000-4000-8000-000000000003', 'qualified', 'matched', 'Matched to 2 partners');

INSERT INTO public.guides (id, slug, city_code, status) VALUES
  ('99999999-0000-4000-8000-000000000001', 'pgtap-draft-guide', 'guangzhou', 'draft'),
  ('99999999-0000-4000-8000-000000000002', 'pgtap-published-guide', 'guangzhou', 'published');

INSERT INTO public.notifications (id, recipient_user_id, notification_type, payload) VALUES
  ('12121212-1212-4212-8212-121212120001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'request_matched', '{"ref":"AFL-2026-TEST01"}'::jsonb),
  ('12121212-1212-4212-8212-121212120002', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'request_matched', '{"ref":"AFL-2026-OTHER"}'::jsonb);

INSERT INTO public.reports (id, entity_type, entity_id, reporter_user_id, category, description, priority, status) VALUES
  ('13131313-1313-4313-8313-131313130001', 'listing', '33333333-3333-4333-8333-333333339901', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'hours_mismatch', 'Horaires inexacts', 'normal', 'open');

INSERT INTO public.moderation_actions (id, report_id, moderator_id, target_entity_type, target_entity_id, decision, reason) VALUES
  ('14141414-1414-4414-8414-141414140001', '13131313-1313-4313-8313-131313130001', 'dddddddd-0000-4000-8000-000000000002', 'listing', '33333333-3333-4333-8333-333333339901', 'dismiss_report', 'Horaires confirmés');

INSERT INTO public.reviews (
  id, author_user_id, listing_id, traceable_interaction_type, traceable_interaction_id,
  overall_rating, comment, status
) VALUES (
  '15151515-1515-4515-8515-151515150001',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
  '33333333-3333-4333-8333-333333339901',
  'logged_contact_event',
  '16161616-1616-4616-8616-161616160001',
  5,
  'Avis en attente de modération',
  'pending_moderation'
);

INSERT INTO public.audit_logs (id, actor_id, actor_role, action, resource_type, resource_id, request_id) VALUES
  ('17171717-1717-4717-8717-171717170001', 'dddddddd-0000-4000-8000-000000000005', 'admin', 'seed_audit_check', 'system', 'baseline', 'req-pgtap-001');

-- =============================================================================
-- 3. Group A (Immutabilité append-only) & Group B (Isolation ANON)
-- =============================================================================
SET LOCAL ROLE anon;

SELECT throws_ok(
  $$UPDATE public.audit_logs SET action = 'tampered' WHERE id = '17171717-1717-4717-8717-171717170001'$$,
  '42501',
  NULL,
  'anon ne peut pas modifier audit_logs'
);

SELECT throws_ok(
  $$DELETE FROM public.audit_logs WHERE id = '17171717-1717-4717-8717-171717170001'$$,
  '42501',
  NULL,
  'anon ne peut pas supprimer dans audit_logs'
);

SELECT is((SELECT count(*)::int FROM public.profiles), 0, 'anon ne peut lire aucun profil utilisateur');
SELECT is((SELECT count(*)::int FROM public.verification_documents), 0, 'anon ne peut lire aucun document KYB');
SELECT is((SELECT count(*)::int FROM public.service_requests), 0, 'anon ne peut lire aucune demande qualifiée');
SELECT is((SELECT count(*)::int FROM public.credit_wallets), 0, 'anon ne peut lire aucun portefeuille crédits');
SELECT is((SELECT count(*)::int FROM public.credit_ledger), 0, 'anon ne peut lire aucune écriture credit_ledger');
SELECT is((SELECT count(*)::int FROM public.audit_logs), 0, 'anon ne peut lire aucun audit_log');

-- Régression 0010 : le libellé « Sponsorisé » doit être visible des visiteurs
SELECT is(
  (SELECT array_agg(id::text ORDER BY id) FROM public.placements WHERE listing_id = '33333333-3333-4333-8333-333333339901'),
  ARRAY['5b5b5b5b-5b5b-45b5-85b5-5b5b5b5b0001'],
  'anon voit le placement d’une campagne active, pas celui d’une campagne brouillon'
);
SELECT is((SELECT count(*)::int FROM public.campaigns), 0, 'anon ne peut toujours pas lire les campagnes (budgets privés)');
SELECT is((SELECT count(*)::int FROM public.organizations), 0, 'anon ne peut lire directement public.organizations (registration_no_encrypted protégé)');

-- =============================================================================
-- 4. Group C (Confidentialité trips, trip_items.private_note & partage par jeton)
-- =============================================================================
SELECT is((SELECT count(*)::int FROM public.trips), 0, 'anon ne peut énumérer aucune table trips');
SELECT is((SELECT count(*)::int FROM public.trip_items), 0, 'anon ne peut lire aucun trip_item ni private_note');

SELECT is(
  (SELECT count(*)::int FROM public.get_shared_trip_by_token('tok-alice-public-01')),
  1,
  'anon peut lire un Sourcing Trip public via son share_token exact'
);

SELECT ok(
  (
    SELECT (payload::text NOT LIKE '%private_note%')
       AND (payload::text NOT LIKE '%Budget plafond confidentiel 8500 USD%')
       AND (payload::text NOT LIKE '%aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1%')
    FROM (SELECT to_jsonb(r) AS payload FROM public.get_shared_trip_by_token('tok-alice-public-01') r) s
  ),
  'get_shared_trip_by_token masque user_id et trip_items.private_note'
);

SELECT is(
  (SELECT count(*)::int FROM public.get_shared_trip_by_token('tok-alice-private-02')),
  0,
  'get_shared_trip_by_token refuse un trip dont is_public_readonly = false'
);

SELECT ok(
  (SELECT count(*)::int >= 1 FROM public.organizations_public),
  'anon peut lire la projection sûre public.organizations_public'
);

SELECT hasnt_column(
  'public',
  'organizations_public',
  'registration_no_encrypted',
  'public.organizations_public ne doit jamais exposer registration_no_encrypted'
);

-- =============================================================================
-- 5. Group D, E, F (Utilisateurs authentifiés Alice & Bob)
-- =============================================================================
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2","role":"authenticated"}', true);

SELECT is(
  (SELECT count(*)::int FROM public.trips),
  0,
  'Bob ne peut pas lire les trips d’Alice même si is_public_readonly = true'
);

SELECT is(
  (SELECT count(*)::int FROM public.organizations),
  0,
  'Un utilisateur non membre et non staff ne peut lire directement public.organizations'
);

-- Group E: claims & reports INSERT constraints
SELECT throws_ok(
  $$INSERT INTO public.claims (listing_id, claimant_user_id, representative_role, status) VALUES ('33333333-3333-4333-8333-333333339901', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'manager', 'approved')$$,
  '42501',
  NULL,
  'Un utilisateur authentifié ne peut pas insérer une revendication déjà approuvée'
);

SELECT throws_ok(
  $$INSERT INTO public.claims (listing_id, claimant_user_id, representative_role, reviewed_by) VALUES ('33333333-3333-4333-8333-333333339901', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'manager', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2')$$,
  '42501',
  NULL,
  'Un utilisateur authentifié ne peut pas forger reviewed_by à l’insertion d’une revendication'
);

SELECT lives_ok(
  $$INSERT INTO public.claims (listing_id, claimant_user_id, representative_role, status) VALUES ('33333333-3333-4333-8333-333333339901', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'manager', 'submitted')$$,
  'Un utilisateur authentifié peut soumettre une revendication au statut submitted'
);

SELECT throws_ok(
  $$INSERT INTO public.reports (entity_type, entity_id, reporter_user_id, category, description, status) VALUES ('listing', '33333333-3333-4333-8333-333333339901', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'spam', 'test', 'resolved')$$,
  '42501',
  NULL,
  'Un utilisateur authentifié ne peut pas insérer un signalement déjà résolu'
);

SELECT lives_ok(
  $$INSERT INTO public.reports (entity_type, entity_id, reporter_user_id, category, description, status, priority) VALUES ('listing', '33333333-3333-4333-8333-333333339901', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'spam', 'Signaler erreur adresse', 'open', 'normal')$$,
  'Un utilisateur authentifié peut créer un signalement légitime open/normal'
);

-- Alice authenticated checks (trips own, profiles.is_blocked, notifications)
SELECT set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1","role":"authenticated"}', true);

SELECT is(
  (SELECT count(*)::int FROM public.trip_items WHERE private_note = 'Budget plafond confidentiel 8500 USD'),
  1,
  'Alice voit sa propre private_note sur son Sourcing Trip'
);

SELECT lives_ok(
  $$UPDATE public.profiles SET display_name = 'Alice Acheteuse Vérifiée' WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'$$,
  'Alice peut mettre à jour son propre display_name'
);

SELECT throws_ok(
  $$UPDATE public.profiles SET is_blocked = true WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'$$,
  '42501',
  NULL,
  'Un utilisateur non-admin ne peut pas modifier profiles.is_blocked'
);

SELECT is(
  (SELECT is_blocked FROM public.profiles WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'),
  false,
  'profiles.is_blocked reste inchangé après tentative non autorisée'
);

SELECT lives_ok(
  $$UPDATE public.notifications SET read_at = now() WHERE id = '12121212-1212-4212-8212-121212120001'$$,
  'Alice peut marquer sa propre notification comme lue (read_at)'
);

SELECT throws_ok(
  $$UPDATE public.notifications SET payload = '{"tampered":true}'::jsonb WHERE id = '12121212-1212-4212-8212-121212120001'$$,
  '42501',
  NULL,
  'Alice ne peut pas modifier le payload d’une notification'
);

SELECT is(
  (SELECT count(*)::int FROM public.notifications WHERE id = '12121212-1212-4212-8212-121212120002'),
  0,
  'Alice ne peut pas voir les notifications de Bob'
);

SELECT is(
  (SELECT count(*)::int FROM public.reviews WHERE id = '15151515-1515-4515-8515-151515150001'),
  0,
  'Alice ne peut pas voir l’avis pending_moderation d’un autre utilisateur'
);

-- Régression 0009 : aucune récursion RLS entre service_requests et request_assignments
SELECT is(
  (SELECT count(*)::int FROM public.service_requests WHERE id = '99999999-9999-4999-8999-999999999997'),
  1,
  'Le demandeur lit sa propre demande qualifiée (pas de récursion RLS service_requests <-> request_assignments)'
);

SELECT lives_ok(
  $$SELECT count(*) FROM public.request_assignments WHERE request_id = '99999999-9999-4999-8999-999999999997'$$,
  'Le demandeur interroge les affectations de sa demande sans récursion RLS'
);

-- Partner A before acceptance
SELECT set_config('request.jwt.claims', '{"sub":"cccccccc-cccc-4ccc-8ccc-ccccccccccc3","role":"authenticated"}', true);

SELECT is(
  (SELECT count(*)::int FROM public.service_requests WHERE id = '99999999-9999-4999-8999-999999999997'),
  0,
  'Le partenaire ne peut pas lire service_requests tant que status != accepted'
);

SELECT is(
  (SELECT count(*)::int FROM public.request_events WHERE request_id = '99999999-9999-4999-8999-999999999997'),
  0,
  'Le partenaire ne peut pas lire request_events avant acceptation'
);

SELECT is(
  (SELECT count(*)::int FROM public.verification_documents),
  0,
  'Même un représentant partenaire ne peut pas lire verification_documents sans rôle verifier'
);

-- =============================================================================
-- 6. Group G (Séparation des rôles Staff : verifier, sales, moderator, editor, admin)
-- =============================================================================
-- Verifier
SELECT set_config('request.jwt.claims', '{"sub":"dddddddd-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}', true);
SELECT ok(
  (SELECT count(*)::int >= 1 FROM public.verification_documents),
  'Le vérificateur peut consulter les documents KYB privés'
);
SELECT is(
  (SELECT (SELECT count(*)::int FROM public.audit_logs)
        + (SELECT count(*)::int FROM public.credit_ledger)
        + (SELECT count(*)::int FROM public.service_requests)),
  0,
  'Le vérificateur n’a accès ni aux audit_logs, ni au credit_ledger, ni aux service_requests'
);

-- Sales
SELECT set_config('request.jwt.claims', '{"sub":"dddddddd-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}', true);
SELECT ok(
  (SELECT (SELECT count(*)::int FROM public.service_requests) >= 1
      AND (SELECT count(*)::int FROM public.credit_wallets) >= 1),
  'Le commercial (sales) accède aux demandes et portefeuilles crédits'
);
SELECT is(
  (SELECT (SELECT count(*)::int FROM public.verification_documents)
        + (SELECT count(*)::int FROM public.moderation_actions)
        + (SELECT count(*)::int FROM public.audit_logs)),
  0,
  'Le commercial (sales) n’accède ni aux documents KYB privés, ni à la modération, ni aux audit_logs'
);

-- Moderator
SELECT set_config('request.jwt.claims', '{"sub":"dddddddd-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}', true);
SELECT ok(
  (SELECT (SELECT count(*)::int FROM public.reports) >= 1
      AND (SELECT count(*)::int FROM public.reviews WHERE status = 'pending_moderation') >= 1),
  'Le modérateur accède aux signalements et avis en attente de modération'
);
SELECT is(
  (SELECT (SELECT count(*)::int FROM public.verification_documents)
        + (SELECT count(*)::int FROM public.credit_ledger)
        + (SELECT count(*)::int FROM public.audit_logs)),
  0,
  'Le modérateur n’accède ni aux documents KYB privés, ni au credit_ledger, ni aux audit_logs'
);

-- Editor
SELECT set_config('request.jwt.claims', '{"sub":"dddddddd-0000-4000-8000-000000000004","role":"authenticated","aal":"aal2"}', true);
SELECT ok(
  (SELECT (SELECT count(*)::int FROM public.listings WHERE status = 'draft') >= 1
      AND (SELECT count(*)::int FROM public.guides WHERE status = 'draft') >= 1),
  'L’éditeur accède aux brouillons de fiches et de guides'
);
SELECT is(
  (SELECT (SELECT count(*)::int FROM public.verification_documents)
        + (SELECT count(*)::int FROM public.service_requests)
        + (SELECT count(*)::int FROM public.audit_logs)),
  0,
  'L’éditeur n’accède ni aux documents KYB, ni aux demandes qualifiées, ni aux audit_logs'
);

-- Admin (includes Group A append-only check on credit_ledger as admin)
SELECT set_config('request.jwt.claims', '{"sub":"dddddddd-0000-4000-8000-000000000005","role":"authenticated","aal":"aal2"}', true);
SELECT ok(
  (SELECT (SELECT count(*)::int FROM public.audit_logs) >= 1
      AND (SELECT count(*)::int FROM public.verification_documents) >= 1),
  'L’administrateur accède aux audit_logs et dossiers de vérification'
);

SELECT throws_ok(
  $$UPDATE public.credit_ledger SET delta = 999 WHERE idempotency_key = 'test-seed-org-a-20'$$,
  '42501',
  NULL,
  'Même un admin ne peut pas modifier credit_ledger (append-only strict)'
);

SELECT throws_ok(
  $$DELETE FROM public.credit_ledger WHERE idempotency_key = 'test-seed-org-a-20'$$,
  '42501',
  NULL,
  'Même un admin ne peut pas supprimer dans credit_ledger (append-only strict)'
);

-- =============================================================================
-- 7. Group H (RPCs Monétisation, Idempotence, Remboursement & Plafond 2 Partenaires)
-- =============================================================================
SELECT throws_ok(
  $$SELECT public.accept_assignment_and_debit_credits('88888888-8888-4888-8888-888888888888', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3', 'idem-unauth-accept-01')$$,
  '42501',
  NULL,
  'authenticated ne peut pas appeler directement accept_assignment_and_debit_credits'
);

SELECT throws_ok(
  $$SELECT public.refund_assignment_credits('88888888-8888-4888-8888-888888888888', 'unreachable_verified_contact', 'dddddddd-0000-4000-8000-000000000005', 'idem-unauth-refund-01')$$,
  '42501',
  NULL,
  'authenticated ne peut pas appeler directement refund_assignment_credits'
);

SELECT throws_ok(
  $$SELECT public.credit_organization_wallet('dddddddd-dddd-4ddd-8ddd-ddddddddddd5', 15, 'b2b_invoice_topup', 'INV-UNAUTH-01', 'dddddddd-0000-4000-8000-000000000003', 'idem-unauth-topup-01')$$,
  '42501',
  NULL,
  'authenticated ne peut pas appeler directement credit_organization_wallet'
);

SET LOCAL ROLE service_role;
SELECT set_config('request.jwt.claims', '{"role":"service_role"}', true);

SELECT lives_ok(
  $$SELECT public.accept_assignment_and_debit_credits('88888888-8888-4888-8888-888888888888', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3', 'idem-accept-0001')$$,
  'service_role exécute accept_assignment_and_debit_credits avec succès'
);

SELECT is(
  (SELECT balance FROM public.credit_wallets WHERE organization_id = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd4'),
  8,
  'Le solde du portefeuille passe de 20 à 8 après débit de 12 crédits'
);

SELECT lives_ok(
  $$SELECT public.accept_assignment_and_debit_credits('88888888-8888-4888-8888-888888888888', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3', 'idem-accept-0001')$$,
  'Le rejeu idempotent avec la même Idempotency-Key réussit sans erreur'
);

SELECT is(
  (SELECT balance FROM public.credit_wallets WHERE organization_id = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd4'),
  8,
  'Aucun double débit sur rejeu de la même Idempotency-Key'
);

SELECT throws_like(
  $$SELECT public.accept_assignment_and_debit_credits('88888888-8888-4888-8888-888888888889', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc4', 'idem-accept-0001')$$,
  '%Idempotency key conflict%',
  'La réutilisation d’une Idempotency-Key sur une autre affectation est rejetée'
);

SELECT throws_like(
  $$SELECT public.refund_assignment_credits('88888888-8888-4888-8888-888888888888', 'unreachable_verified_contact', 'dddddddd-0000-4000-8000-000000000005', 'idem-accept-0001')$$,
  '%Idempotency key conflict%',
  'La réutilisation cross-RPC d’une Idempotency-Key d’acceptation dans refund_assignment_credits est rejetée'
);

-- Vérifie qu'après acceptation, partner_rep lit service_requests et request_events
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"cccccccc-cccc-4ccc-8ccc-ccccccccccc3","role":"authenticated"}', true);

SELECT is(
  (
    SELECT (SELECT count(*)::int FROM public.service_requests WHERE id = '99999999-9999-4999-8999-999999999997')
         + (SELECT CASE WHEN count(*) >= 1 THEN 1 ELSE 0 END FROM public.request_events WHERE request_id = '99999999-9999-4999-8999-999999999997')
  ),
  2,
  'Après acceptation, le partenaire lit la demande et le journal request_events associé'
);

SET LOCAL ROLE service_role;
SELECT set_config('request.jwt.claims', '{"role":"service_role"}', true);

-- Idempotence à coût 0
SELECT lives_ok(
  $$SELECT public.accept_assignment_and_debit_credits('88888888-8888-4888-8888-888888888890', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3', 'idem-zero-00001')$$,
  'L’acceptation à coût zéro (credit_cost = 0) réussit'
);

SELECT lives_ok(
  $$SELECT public.accept_assignment_and_debit_credits('88888888-8888-4888-8888-888888888890', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3', 'idem-zero-00001')$$,
  'Le rejeu idempotent à coût zéro (credit_cost = 0) réussit sans erreur'
);

SELECT throws_like(
  $$SELECT public.accept_assignment_and_debit_credits('88888888-8888-4888-8888-888888888890', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3', 'idem-zero-00002')$$,
  '%cannot be accepted from status accepted%',
  'Un second appel coût zéro avec une clé différente est rejeté'
);

-- Solde insuffisant sur org_b (5 < 12)
SELECT throws_like(
  $$SELECT public.accept_assignment_and_debit_credits('88888888-8888-4888-8888-888888888889', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc4', 'idem-orgb-insuff-01')$$,
  '%Insufficient credit balance%',
  'L’acceptation échoue si le solde du portefeuille partenaire est insuffisant'
);

-- Remboursement idempotent
SELECT lives_ok(
  $$SELECT public.refund_assignment_credits('88888888-8888-4888-8888-888888888888', 'unreachable_verified_contact', 'dddddddd-0000-4000-8000-000000000005', 'idem-refund-0001')$$,
  'refund_assignment_credits restitue les crédits pour motif objectif'
);

SELECT is(
  (SELECT balance FROM public.credit_wallets WHERE organization_id = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd4'),
  20,
  'Le solde du portefeuille est intégralement restitué (8 -> 20)'
);

SELECT is(
  (SELECT status::text FROM public.service_requests WHERE id = '99999999-9999-4999-8999-999999999997'),
  'invalid',
  'La demande associée passe au statut invalid lors du remboursement'
);

SELECT lives_ok(
  $$SELECT public.refund_assignment_credits('88888888-8888-4888-8888-888888888888', 'unreachable_verified_contact', 'dddddddd-0000-4000-8000-000000000005', 'idem-refund-0001')$$,
  'Le rejeu idempotent de refund_assignment_credits réussit sans double crédit'
);

SELECT is(
  (SELECT balance FROM public.credit_wallets WHERE organization_id = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd4'),
  20,
  'Aucun double remboursement sur rejeu idempotent'
);

SELECT throws_like(
  $$SELECT public.refund_assignment_credits('88888888-8888-4888-8888-888888888888', 'unreachable_verified_contact', 'dddddddd-0000-4000-8000-000000000005', 'idem-refund-0002')$$,
  '%cannot be refunded from status refunded%',
  'Un remboursement ultérieur avec une nouvelle clé est rejeté'
);

-- Rechargement portefeuille (top-up), garde solde négatif, idempotence & rejet cross-RPC
SELECT lives_ok(
  $$SELECT public.credit_organization_wallet('dddddddd-dddd-4ddd-8ddd-ddddddddddd5', 15, 'b2b_invoice_topup', 'INV-TEST-001', 'dddddddd-0000-4000-8000-000000000003', 'idem-topup-0001')$$,
  'credit_organization_wallet crédite le portefeuille de l’organisation B (5 -> 20)'
);

SELECT is(
  (SELECT balance FROM public.credit_wallets WHERE organization_id = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd5'),
  20,
  'Le solde du portefeuille de l’organisation B passe à 20'
);

SELECT lives_ok(
  $$SELECT public.credit_organization_wallet('dddddddd-dddd-4ddd-8ddd-ddddddddddd5', 15, 'b2b_invoice_topup', 'INV-TEST-001', 'dddddddd-0000-4000-8000-000000000003', 'idem-topup-0001')$$,
  'Le rejeu idempotent de credit_organization_wallet réussit sans double crédit'
);

SELECT is(
  (SELECT balance FROM public.credit_wallets WHERE organization_id = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd5'),
  20,
  'Aucun double crédit sur rejeu idempotent de credit_organization_wallet'
);

SELECT throws_like(
  $$SELECT public.credit_organization_wallet('dddddddd-dddd-4ddd-8ddd-ddddddddddd5', -25, 'manual_adjustment', 'ADJ-NEG-001', 'dddddddd-0000-4000-8000-000000000003', 'idem-topup-neg-01')$$,
  '%cannot be negative%',
  'credit_organization_wallet rejette tout ajustement menant à un solde négatif'
);

SELECT throws_like(
  $$SELECT public.credit_organization_wallet('dddddddd-dddd-4ddd-8ddd-ddddddddddd4', 10, 'promo_credit', 'PROMO-CROSS-01', 'dddddddd-0000-4000-8000-000000000003', 'idem-accept-0001')$$,
  '%Idempotency key conflict%',
  'credit_organization_wallet rejette la réutilisation cross-RPC d’une Idempotency-Key'
);

-- Plafond max-2 partenaires & prérequis contact vérifié + consentement
-- (Sur 99999999-...-9998 il y a 1 affectation active ...8890; on ajoute une 2e puis on teste le rejet de la 3e)
INSERT INTO public.request_assignments (
  id, request_id, organization_id, credit_cost, status, expires_at
) VALUES (
  '88888888-8888-4888-8888-888888888891',
  '99999999-9999-4999-8999-999999999998',
  'dddddddd-dddd-4ddd-8ddd-ddddddddddd5',
  5,
  'offered',
  now() + interval '24 hours'
);

SELECT throws_like(
  $$INSERT INTO public.request_assignments (request_id, organization_id, credit_cost, status, expires_at) VALUES ('99999999-9999-4999-8999-999999999998', 'dddddddd-dddd-4ddd-8ddd-ddddddddddd6', 5, 'offered', now() + interval '24 hours')$$,
  '%maximum of 2 active partner recipients%',
  'Le déclencheur SQL bloque toute 3e affectation active sur une même demande'
);

SELECT throws_like(
  $$INSERT INTO public.request_assignments (request_id, organization_id, credit_cost, status, expires_at) VALUES ('99999999-9999-4999-8999-999999999999', 'dddddddd-dddd-4ddd-8ddd-ddddddddddd4', 5, 'offered', now() + interval '24 hours')$$,
  '%before contact verification%',
  'Le déclencheur SQL bloque toute distribution sans contact vérifié ni consentement'
);

-- =============================================================================
-- 8. Group I (Suppression de compte, anonymisation PII & intégrité FK auth.users)
-- =============================================================================
SELECT throws_like(
  $$SELECT public.delete_user_account_and_anonymize('cccccccc-cccc-4ccc-8ccc-ccccccccccc3')$$,
  '%sole active owner%',
  'delete_user_account_and_anonymize bloque la suppression du seul propriétaire actif d’une organisation'
);

INSERT INTO public.credit_ledger (
  organization_id, delta, entry_reason, idempotency_key, created_by
) VALUES (
  'dddddddd-dddd-4ddd-8ddd-ddddddddddd6',
  1,
  'promo_credit',
  'test-seed-alice-ledger-1',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'
);

SELECT lives_ok(
  $$SELECT public.delete_user_account_and_anonymize('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1')$$,
  'delete_user_account_and_anonymize anonymise un compte utilisateur non-propriétaire'
);

SELECT is(
  (SELECT display_name FROM public.profiles WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'),
  'Deleted User',
  'Le profil supprimé est anonymisé en Deleted User'
);

SELECT is(
  (SELECT count(*)::int FROM public.trips WHERE user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'),
  0,
  'Les Sourcing Trips de l’utilisateur supprimé sont supprimés'
);

SELECT is(
  (SELECT count(*)::int FROM public.service_requests WHERE requester_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'),
  0,
  'service_requests.requester_id est anonymisé et détaché lors de la suppression'
);

-- Retour au rôle par défaut (postgres) pour tester la cascade DELETE FROM auth.users
RESET ROLE;
SELECT set_config('request.jwt.claims', '{}', true);

SELECT lives_ok(
  $$DELETE FROM auth.users WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'$$,
  'DELETE FROM auth.users réussit sans erreur FK malgré des lignes credit_ledger antérieures'
);

SELECT is(
  (SELECT count(*)::int FROM public.credit_ledger WHERE idempotency_key = 'test-seed-alice-ledger-1' AND created_by IS NULL),
  1,
  'credit_ledger conserve son écriture comptable avec created_by mis à NULL (ON DELETE SET NULL)'
);

-- =============================================================================
-- Migration 0011: MFA (aal2) required for staff + phone numbers China / Africa
-- =============================================================================
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"dddddddd-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}', true);
SELECT is(
  (SELECT count(*)::int FROM public.verification_documents),
  0,
  'Un vérificateur sans A2F (aal1) ne voit aucun document KYB'
);
RESET ROLE;
SELECT set_config('request.jwt.claims', '{}', true);

SELECT ok(
  public.is_allowed_phone_e164('+8613812345678') AND public.is_allowed_phone_e164('+2250707070707') AND public.is_allowed_phone_e164('+2348031234567'),
  'Numéros chinois et africains acceptés'
);
SELECT ok(
  NOT public.is_allowed_phone_e164('+33612345678') AND NOT public.is_allowed_phone_e164('+12025550123') AND NOT public.is_allowed_phone_e164('+262692123456'),
  'Numéros hors Chine / Afrique refusés (France, USA, Réunion)'
);
SELECT throws_ok(
  $$UPDATE public.profiles SET phone_e164 = '+33612345678' WHERE id = 'dddddddd-0000-4000-8000-000000000002'$$,
  '23514',
  NULL,
  'La contrainte profiles_phone_e164_allowed bloque un numéro non autorisé'
);
SELECT lives_ok(
  $$UPDATE public.profiles SET phone_e164 = '+8613812345678' WHERE id = 'dddddddd-0000-4000-8000-000000000002'$$,
  'Un numéro chinois valide est enregistré'
);

SELECT * FROM finish();
ROLLBACK;
