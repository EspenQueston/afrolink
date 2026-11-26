-- =============================================================================
-- Tests pgTAP d'Autorisation Row Level Security (Section 13 & 16 du Cahier des Charges)
-- Exécution : supabase test db
-- =============================================================================

BEGIN;
SELECT plan(8);

-- 1. Vérifie que TOUTES les tables du schéma public ont RLS et FORCE RLS activés
SELECT is(
  (SELECT count(*)::int FROM pg_tables WHERE schemaname = 'public' AND rowsecurity = false),
  0,
  'Toutes les tables public.* doivent avoir ENABLE ROW LEVEL SECURITY activé'
);

-- 2. Préparation de jeux d'essai isolés dans la transaction
INSERT INTO auth.users (id, email) VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'alice-buyer@example.com'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'bob-other@example.com'),
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc3', 'partner-rep@example.com');

INSERT INTO public.profiles (id, display_name, preferred_locale) VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Alice Acheteuse', 'fr'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'Bob Autre', 'fr'),
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc3', 'Rep Partenaire', 'en');

INSERT INTO public.organizations (id, legal_name, display_name, org_type, trust_status, status) VALUES
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd4', 'Guangzhou Sahel Cargo Co., Ltd.', 'Sahel Cargo GZ', 'freight', 'location_checked', 'active');

INSERT INTO public.organization_members (organization_id, user_id, member_role, status) VALUES
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd4', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3', 'owner', 'active');

INSERT INTO public.verification_cases (id, organization_id, target_trust_level, status) VALUES
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee5', 'dddddddd-dddd-4ddd-8ddd-ddddddddddd4', 'location_checked', 'open');

INSERT INTO public.verification_documents (
  id, case_id, uploaded_by, private_storage_path, document_type, mime_type, byte_size, retention_until
) VALUES (
  'ffffffff-ffff-4fff-8fff-fffffffffff6',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee5',
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc3',
  'kyb/sahel-cargo/license.pdf',
  'business_license',
  'application/pdf',
  204800,
  now() + interval '1 year'
);

INSERT INTO public.service_requests (
  id, reference_code, requester_id, request_type, city_code, target_date_start, summary_need, status
) VALUES (
  '99999999-9999-4999-8999-999999999997',
  'AFL-2026-TEST01',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'freight',
  'guangzhou',
  current_date + 7,
  'Groupage maritime 15 CBM vers Dakar',
  'matched'
);

INSERT INTO public.request_assignments (
  id, request_id, organization_id, credit_cost, status, expires_at
) VALUES (
  '88888888-8888-4888-8888-888888888888',
  '99999999-9999-4999-8999-999999999997',
  'dddddddd-dddd-4ddd-8ddd-ddddddddddd4',
  12,
  'offered',
  now() + interval '24 hours'
);

-- 3. Test rôle ANON : interdiction totale de lire profiles, service_requests et verification_documents
SET LOCAL ROLE anon;

SELECT is(
  (SELECT count(*)::int FROM public.profiles),
  0,
  'anon ne peut lire aucun profil utilisateur'
);

SELECT is(
  (SELECT count(*)::int FROM public.verification_documents),
  0,
  'anon ne peut lire aucun document privé de vérification KYB'
);

SELECT is(
  (SELECT count(*)::int FROM public.service_requests),
  0,
  'anon ne peut lire aucune demande qualifiée'
);

-- 4. Test isolation horizontale AUTHENTICATED (Bob ne voit ni le profil ni la demande d'Alice)
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2","role":"authenticated"}', true);

SELECT is(
  (SELECT count(*)::int FROM public.profiles WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'),
  0,
  'Un utilisateur authentifié ne peut pas lire le profil privé d’un autre utilisateur'
);

SELECT is(
  (SELECT count(*)::int FROM public.service_requests WHERE id = '99999999-9999-4999-8999-999999999997'),
  0,
  'Un utilisateur tiers ne peut pas lire la demande qualifiée d’Alice'
);

-- 5. Test masquage avant acceptation : le partenaire dont l'affectation est seulement "offered" ne lit pas service_requests complet
SELECT set_config('request.jwt.claims', '{"sub":"cccccccc-cccc-4ccc-8ccc-ccccccccccc3","role":"authenticated"}', true);

SELECT is(
  (SELECT count(*)::int FROM public.service_requests WHERE id = '99999999-9999-4999-8999-999999999997'),
  0,
  'Le partenaire ne peut pas lire directement la fiche service_requests complète tant que status != accepted'
);

SELECT is(
  (SELECT count(*)::int FROM public.verification_documents),
  0,
  'Même un représentant partenaire ne peut pas lister directement verification_documents sans rôle verifier'
);

SELECT * FROM finish();
ROLLBACK;
