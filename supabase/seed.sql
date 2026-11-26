-- =============================================================================
-- Seed Initial AfroLink — Corridor Pilote Guangzhou & Foshan
-- =============================================================================

INSERT INTO public.roles (role_key, label, description) VALUES
  ('verifier', 'Vérificateur KYB/Terrain', 'Contrôle documentaire et sur site des organisations et fiches'),
  ('moderator', 'Modérateur Confiance', 'Traitement des avis, signalements et suspensions provisoires'),
  ('sales', 'Commercial B2B', 'Gestion du pipeline partenaire, offres, crédits et campagnes'),
  ('editor', 'Éditeur Contenu & Traduction', 'Rédaction et validation multilingue des fiches et guides'),
  ('admin', 'Administrateur Plateforme', 'Configuration système, RBAC et audit sécurité')
ON CONFLICT (role_key) DO NOTHING;

INSERT INTO public.plans (tier, name, included_monthly_credits, catalog_price_usd, features) VALUES
  ('starter', 'Starter', 0, 0, '{"claimedProfile": true, "publicStats": false}'::jsonb),
  ('verified', 'Verified', 20, 49, '{"claimedProfile": true, "verifiedBadgeEligible": true}'::jsonb),
  ('growth', 'Growth', 60, 149, '{"claimedProfile": true, "leadAlertsPriority": true}'::jsonb),
  ('business', 'Business', 150, 349, '{"claimedProfile": true, "sponsoredCampaignsEligible": true}'::jsonb)
ON CONFLICT (tier) DO NOTHING;

INSERT INTO public.cities (code, name_fr, name_en, name_zh, center_location) VALUES
  ('guangzhou', 'Guangzhou (Canton)', 'Guangzhou', '广州市', extensions.ST_GeogFromText('SRID=4326;POINT(113.2644 23.1291)')),
  ('foshan', 'Foshan', 'Foshan', '佛山市', extensions.ST_GeogFromText('SRID=4326;POINT(113.1214 23.0215)'))
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.districts (id, city_code, slug, name_fr, name_en, name_zh, center_location) VALUES
  ('11111111-1111-4111-8111-111111111101', 'guangzhou', 'yuexiu-xiaobei', 'Yuexiu (Xiaobei / Sanyuanli)', 'Yuexiu (Xiaobei / Sanyuanli)', '越秀区（小北/三元里）', extensions.ST_GeogFromText('SRID=4326;POINT(113.2775 23.1445)')),
  ('11111111-1111-4111-8111-111111111102', 'guangzhou', 'baiyun-logistics', 'Baiyun (Hub Logistique & Cuir)', 'Baiyun (Logistics & Leather Hub)', '白云区', extensions.ST_GeogFromText('SRID=4326;POINT(113.2628 23.1623)')),
  ('11111111-1111-4111-8111-111111111103', 'guangzhou', 'haizhu-pazhou', 'Haizhu (Pazhou / Canton Fair)', 'Haizhu (Pazhou / Canton Fair)', '海珠区（琶洲）', extensions.ST_GeogFromText('SRID=4326;POINT(113.3592 23.1005)')),
  ('11111111-1111-4111-8111-111111111104', 'foshan', 'shunde-lecong', 'Shunde (Lecong — Cité du Meuble)', 'Shunde (Lecong Furniture City)', '顺德区（乐从家具城）', extensions.ST_GeogFromText('SRID=4326;POINT(113.0972 22.9564)')),
  ('11111111-1111-4111-8111-111111111105', 'foshan', 'chancheng-ceramics', 'Chancheng (Céramique & Matériaux)', 'Chancheng (Ceramics & Building Materials)', '禅城区', extensions.ST_GeogFromText('SRID=4326;POINT(113.1120 23.0095)'))
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.categories (id, slug, icon_key, sort_order) VALUES
  ('22222222-2222-4222-8222-222222222201', 'markets', 'store', 1),
  ('22222222-2222-4222-8222-222222222202', 'freight', 'ship', 2),
  ('22222222-2222-4222-8222-222222222203', 'sourcing', 'package-search', 3),
  ('22222222-2222-4222-8222-222222222204', 'interpreters', 'languages', 4),
  ('22222222-2222-4222-8222-222222222205', 'hotels', 'building-2', 5),
  ('22222222-2222-4222-8222-222222222206', 'offices', 'briefcase', 6),
  ('22222222-2222-4222-8222-222222222207', 'restaurants', 'utensils', 7),
  ('22222222-2222-4222-8222-222222222208', 'business_services', 'landmark', 8)
ON CONFLICT (slug) DO NOTHING;
