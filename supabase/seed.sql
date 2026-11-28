-- =============================================================================
-- Seed Initial AfroLink — Corridor Pilote Guangzhou & Foshan (Idempotent)
-- =============================================================================

INSERT INTO public.roles (role_key, label, description) VALUES
  ('verifier', 'Vérificateur KYB/Terrain', 'Contrôle documentaire et sur site des organisations et fiches'),
  ('moderator', 'Modérateur Confiance', 'Traitement des avis, signalements et suspensions provisoires'),
  ('sales', 'Commercial B2B', 'Gestion du pipeline partenaire, offres, crédits et campagnes'),
  ('editor', 'Éditeur Contenu & Traduction', 'Rédaction et validation multilingue des fiches et guides'),
  ('admin', 'Administrateur Plateforme', 'Configuration système, RBAC et audit sécurité')
ON CONFLICT (role_key) DO NOTHING;

INSERT INTO public.permissions (permission_key, domain, description) VALUES
  ('catalog:write', 'catalog', 'Création, édition et publication des fiches du catalogue'),
  ('guides:publish', 'content', 'Rédaction et publication des guides éditoriaux multilingues'),
  ('verification:review', 'verification', 'Instruction des demandes de revendication et dossiers KYB'),
  ('verification:read_private_docs', 'verification', 'Accès aux pièces justificatives KYB privées'),
  ('moderation:act', 'moderation', 'Traitement des signalements et modération des avis'),
  ('sales:manage_pipeline', 'sales', 'Qualification et affectation des demandes B2B aux partenaires'),
  ('sales:manage_credits', 'sales', 'Rechargement et ajustement des portefeuilles de crédits partenaires'),
  ('admin:manage_roles', 'admin', 'Attribution et révocation des rôles staff internes'),
  ('admin:read_audit_logs', 'admin', 'Consultation du journal d’audit sécurité append-only'),
  ('admin:configure_pricing', 'admin', 'Configuration des grilles tarifaires et plans partenaires')
ON CONFLICT (permission_key) DO NOTHING;

INSERT INTO public.role_permissions (role_key, permission_key) VALUES
  ('editor', 'catalog:write'),
  ('editor', 'guides:publish'),
  ('verifier', 'verification:review'),
  ('verifier', 'verification:read_private_docs'),
  ('moderator', 'moderation:act'),
  ('sales', 'sales:manage_pipeline'),
  ('sales', 'sales:manage_credits'),
  ('admin', 'catalog:write'),
  ('admin', 'guides:publish'),
  ('admin', 'verification:review'),
  ('admin', 'verification:read_private_docs'),
  ('admin', 'moderation:act'),
  ('admin', 'sales:manage_pipeline'),
  ('admin', 'sales:manage_credits'),
  ('admin', 'admin:manage_roles'),
  ('admin', 'admin:read_audit_logs'),
  ('admin', 'admin:configure_pricing')
ON CONFLICT (role_key, permission_key) DO NOTHING;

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

INSERT INTO public.category_translations (category_id, locale, name, description) VALUES
  ('22222222-2222-4222-8222-222222222201', 'fr', 'Marchés & centres spécialisés', 'Marchés de gros textile, cuir, électronique, mobilier et matériaux de construction.'),
  ('22222222-2222-4222-8222-222222222201', 'en', 'Wholesale markets & trade plazas', 'Specialized wholesale plazas for apparel, leather, electronics, furniture and tiles.'),
  ('22222222-2222-4222-8222-222222222202', 'fr', 'Transitaires & logistique', 'Groupage maritime LCL/FCL, fret aérien, entreposage et dédouanement vers l’Afrique.'),
  ('22222222-2222-4222-8222-222222222202', 'en', 'Freight forwarders & logistics', 'LCL/FCL sea consolidation, air cargo, warehousing and customs corridors to Africa.'),
  ('22222222-2222-4222-8222-222222222203', 'fr', 'Agents d’achat & sourcing', 'Recherche fournisseurs, négociation usine, contrôle qualité et suivi de chargement.'),
  ('22222222-2222-4222-8222-222222222203', 'en', 'Sourcing & purchasing agents', 'Supplier vetting, factory audits, pre-shipment QC and container loading oversight.'),
  ('22222222-2222-4222-8222-222222222204', 'fr', 'Interprètes & accompagnateurs', 'Interprètes techniques FR/EN/PT/Mandarin pour salons, marchés et visites d’usine.'),
  ('22222222-2222-4222-8222-222222222204', 'en', 'Interpreters & trade guides', 'Technical FR/EN/PT/Mandarin interpreters for trade fairs, markets and factory visits.'),
  ('22222222-2222-4222-8222-222222222205', 'fr', 'Hôtels & hébergements pro', 'Hôtels d’affaires et appart-hôtels proches de Xiaobei, Sanyuanli et Pazhou.'),
  ('22222222-2222-4222-8222-222222222205', 'en', 'Business hotels & stays', 'Business hotels and serviced stays near Xiaobei, Sanyuanli and Pazhou.'),
  ('22222222-2222-4222-8222-222222222206', 'fr', 'Bureaux, coworkings & salles', 'Bureaux équipés, salles de réunion et espaces de travail pour acheteurs et représentants.'),
  ('22222222-2222-4222-8222-222222222206', 'en', 'Offices, coworking & meeting rooms', 'Serviced offices, meeting rooms and flexible trade desks in Guangzhou & Foshan.'),
  ('22222222-2222-4222-8222-222222222207', 'fr', 'Restaurants, cafés & lieux communautaires', 'Tables halal, cuisines ouest/centrafricaines et points de rencontre professionnels.'),
  ('22222222-2222-4222-8222-222222222207', 'en', 'Restaurants, cafés & community hubs', 'Halal dining, African kitchens and trusted business meeting cafés.'),
  ('22222222-2222-4222-8222-222222222208', 'fr', 'Services aux entreprises', 'Accompagnement juridique, création d’entité, comptabilité et conformité export.'),
  ('22222222-2222-4222-8222-222222222208', 'en', 'Corporate & business support', 'Company setup orientation, accounting, tax compliance and B2B advisory.')
ON CONFLICT (category_id, locale) DO NOTHING;

INSERT INTO public.organizations (
  id, legal_name, display_name, org_type, registration_no_encrypted, trust_status, last_verified_at, verification_expires_at, status
) VALUES
  (
    '44444444-4444-4444-8444-444444444401',
    'Guangzhou Sahel Pearl International Freight Co., Ltd.',
    'Sahel Pearl Cargo',
    'freight',
    NULL,
    'performance_observed',
    '2026-10-18T09:00:00.000Z',
    '2027-10-18T09:00:00.000Z',
    'active'
  ),
  (
    '44444444-4444-4444-8444-444444444403',
    'Foshan Kora Sourcing & Quality Control Advisory Ltd.',
    'Kora Sourcing Foshan',
    'sourcing',
    NULL,
    'identity_checked',
    '2026-09-25T10:00:00.000Z',
    '2027-09-25T10:00:00.000Z',
    'active'
  ),
  (
    '44444444-4444-4444-8444-444444444404',
    'Guangzhou LinguaBridge Trade Interpretation Studio',
    'LinguaBridge Pazhou',
    'interpretation',
    NULL,
    'claimed',
    '2026-10-05T14:00:00.000Z',
    NULL,
    'active'
  ),
  (
    '44444444-4444-4444-8444-444444444405',
    'Guangzhou Horizon Trade Residences & Workspaces Co., Ltd.',
    'Horizon Business Suites',
    'hospitality_office',
    NULL,
    'location_checked',
    '2026-10-12T10:00:00.000Z',
    '2027-10-12T10:00:00.000Z',
    'active'
  ),
  (
    '44444444-4444-4444-8444-444444444406',
    'Foshan Pearl Delta Corporate Advisory Services Ltd.',
    'Pearl Delta Advisory',
    'business_support',
    NULL,
    'identity_checked',
    '2026-10-20T11:00:00.000Z',
    '2027-10-20T11:00:00.000Z',
    'active'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.credit_wallets (organization_id, balance) VALUES
  ('44444444-4444-4444-8444-444444444401', 60),
  ('44444444-4444-4444-8444-444444444403', 20),
  ('44444444-4444-4444-8444-444444444404', 15),
  ('44444444-4444-4444-8444-444444444405', 10),
  ('44444444-4444-4444-8444-444444444406', 25)
ON CONFLICT (organization_id) DO NOTHING;

INSERT INTO public.credit_ledger (
  organization_id, delta, entry_reason, idempotency_key, external_ref
) VALUES
  ('44444444-4444-4444-8444-444444444401', 60, 'initial_grant', 'seed-wallet-init-4401', 'pilot-seed-2026'),
  ('44444444-4444-4444-8444-444444444403', 20, 'initial_grant', 'seed-wallet-init-4403', 'pilot-seed-2026'),
  ('44444444-4444-4444-8444-444444444404', 15, 'initial_grant', 'seed-wallet-init-4404', 'pilot-seed-2026'),
  ('44444444-4444-4444-8444-444444444405', 10, 'initial_grant', 'seed-wallet-init-4405', 'pilot-seed-2026'),
  ('44444444-4444-4444-8444-444444444406', 25, 'initial_grant', 'seed-wallet-init-4406', 'pilot-seed-2026')
ON CONFLICT (idempotency_key) DO NOTHING;

INSERT INTO public.listings (
  id, organization_id, primary_category_id, slug, official_name, common_name,
  status, trust_status, city_code, district_id, address_zh, nearest_metro_or_landmark,
  location, gcj02_lat, gcj02_lng, spoken_languages, price_band,
  last_checked_at, verification_expires_at, published_at
) VALUES
  (
    '33333333-3333-4333-8333-333333333301',
    '44444444-4444-4444-8444-444444444401',
    '22222222-2222-4222-8222-222222222202',
    'sahel-pearl-logistics-baiyun',
    'Guangzhou Sahel Pearl International Freight Co., Ltd.',
    'Sahel Pearl Cargo',
    'published',
    'performance_observed',
    'guangzhou',
    '11111111-1111-4111-8111-111111111102',
    '广州市白云区石井大道货运中心B栋108号',
    'Métro Ligne 8 — Shijing (Sortie B)',
    extensions.ST_GeogFromText('SRID=4326;POINT(113.2412 23.2015)'),
    23.198848,
    113.246530,
    ARRAY['fr', 'en', 'zh-CN']::public.app_locale[],
    2,
    '2026-10-18T09:00:00.000Z',
    '2027-10-18T09:00:00.000Z',
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333302',
    NULL,
    '22222222-2222-4222-8222-222222222201',
    'canaan-export-apparel-market-yuexiu',
    '迦南外贸服装城 (Canaan Export Clothes Wholesale Plaza)',
    'Marché Canaan',
    'published',
    'location_checked',
    'guangzhou',
    '11111111-1111-4111-8111-111111111101',
    '广州市越秀区广园西路94号迦南外贸服装城',
    'Métro Sanyuanli (Ligne 2) — 8 min à pied',
    extensions.ST_GeogFromText('SRID=4326;POINT(113.2591 23.1582)'),
    23.155532,
    113.264429,
    ARRAY['en', 'fr', 'zh-CN']::public.app_locale[],
    2,
    '2026-11-02T08:30:00.000Z',
    '2027-11-02T08:30:00.000Z',
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333303',
    '44444444-4444-4444-8444-444444444403',
    '22222222-2222-4222-8222-222222222203',
    'lecong-louvre-furniture-sourcing-desk',
    'Foshan Kora Sourcing & Quality Control Advisory Ltd.',
    'Kora Sourcing Foshan',
    'published',
    'identity_checked',
    'foshan',
    '11111111-1111-4111-8111-111111111104',
    '佛山市顺德区乐从镇家具大道商会大厦904室',
    'Face au pôle mobilier Lecong / Métro Guangfo瀾石 + taxi 12 min',
    extensions.ST_GeogFromText('SRID=4326;POINT(113.0972 22.9564)'),
    22.953830,
    113.102685,
    ARRAY['fr', 'en', 'pt', 'zh-CN']::public.app_locale[],
    3,
    '2026-09-25T10:00:00.000Z',
    '2027-09-25T10:00:00.000Z',
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333304',
    '44444444-4444-4444-8444-444444444404',
    '22222222-2222-4222-8222-222222222204',
    'amina-lingua-pazhou-interpreters',
    'Guangzhou LinguaBridge Trade Interpretation Studio',
    'LinguaBridge Pazhou',
    'published',
    'claimed',
    'guangzhou',
    '11111111-1111-4111-8111-111111111103',
    '广州市海珠区新港东路1068号中洲中心南塔1206',
    'Métro Pazhou (Ligne 8 — Complexe Canton Fair)',
    extensions.ST_GeogFromText('SRID=4326;POINT(113.3592 23.1005)'),
    23.097958,
    113.364687,
    ARRAY['fr', 'en', 'zh-CN']::public.app_locale[],
    2,
    '2026-10-05T14:00:00.000Z',
    NULL,
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333305',
    '44444444-4444-4444-8444-444444444405',
    '22222222-2222-4222-8222-222222222205',
    'xiaobei-horizon-business-hotel',
    'Guangzhou Horizon Trade Residences & Workspaces Co., Ltd. — Xiaobei Hotel',
    'Horizon Business Hotel Xiaobei',
    'published',
    'location_checked',
    'guangzhou',
    '11111111-1111-4111-8111-111111111101',
    '广州市越秀区环市中路308号',
    'Métro Xiaobei (Ligne 5 — Sortie C)',
    extensions.ST_GeogFromText('SRID=4326;POINT(113.2779 23.1452)'),
    23.142530,
    113.283210,
    ARRAY['fr', 'en', 'zh-CN']::public.app_locale[],
    2,
    '2026-10-12T10:00:00.000Z',
    '2027-10-12T10:00:00.000Z',
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333306',
    '44444444-4444-4444-8444-444444444405',
    '22222222-2222-4222-8222-222222222206',
    'pazhou-trade-coworking-hub',
    'Guangzhou Horizon Trade Residences & Workspaces Co., Ltd. — Pazhou Hub',
    'Pazhou Trade Coworking',
    'published',
    'location_checked',
    'guangzhou',
    '11111111-1111-4111-8111-111111111103',
    '广州市海珠区新港东路1000号保利世贸中心C座1608室',
    'Métro Pazhou (Ligne 8 — Sortie PWTC)',
    extensions.ST_GeogFromText('SRID=4326;POINT(113.3621 23.0998)'),
    23.097250,
    113.367580,
    ARRAY['en', 'fr', 'zh-CN']::public.app_locale[],
    3,
    '2026-10-12T10:00:00.000Z',
    '2027-10-12T10:00:00.000Z',
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333307',
    NULL,
    '22222222-2222-4222-8222-222222222207',
    'dengfeng-teranga-halal-table-xiaobei',
    '广州市越秀区登峰非洲风味清真餐厅',
    'Table Teranga Xiaobei',
    'published',
    'unclaimed',
    'guangzhou',
    '11111111-1111-4111-8111-111111111101',
    '广州市越秀区登峰街宝汉直街22号二楼',
    'Proche Baohan Zhijie / Métro Xiaobei (Ligne 5)',
    extensions.ST_GeogFromText('SRID=4326;POINT(113.2812 23.1491)'),
    23.146430,
    113.286510,
    ARRAY['fr', 'en', 'zh-CN']::public.app_locale[],
    1,
    '2026-10-22T12:00:00.000Z',
    NULL,
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333308',
    '44444444-4444-4444-8444-444444444406',
    '22222222-2222-4222-8222-222222222208',
    'chancheng-pearl-delta-business-advisory',
    'Foshan Pearl Delta Corporate Advisory Services Ltd.',
    'Pearl Delta Advisory Chancheng',
    'published',
    'identity_checked',
    'foshan',
    '11111111-1111-4111-8111-111111111105',
    '佛山市禅城区季华四路115号宏宇国金大厦A座1402室',
    'Proche China Ceramics City / Métro Jihua Park',
    extensions.ST_GeogFromText('SRID=4326;POINT(113.1068 23.0082)'),
    23.005620,
    113.112240,
    ARRAY['en', 'fr', 'zh-CN']::public.app_locale[],
    3,
    '2026-10-20T11:00:00.000Z',
    '2027-10-20T11:00:00.000Z',
    now()
  )
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.campaigns (id, organization_id, name, starts_at, ends_at, budget_usd, status) VALUES
  (
    '55555555-5555-4555-8555-555555555501',
    '44444444-4444-4444-8444-444444444403',
    'Foshan Lecong Sourcing Spotlight 2026',
    '2026-01-01T00:00:00.000Z',
    '2027-12-31T23:59:59.000Z',
    1200.00,
    'active'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.placements (id, campaign_id, listing_id, slot_key, target_city_code, max_impressions, impressions_count) VALUES
  (
    '55555555-5555-4555-8555-555555555511',
    '55555555-5555-4555-8555-555555555501',
    '33333333-3333-4333-8333-333333333303',
    'category_top_sponsored',
    'foshan',
    50000,
    0
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.listing_translations (
  listing_id, locale, title, summary, description, address_translated, services_tags, seo_title, seo_description, translation_status
) VALUES
  (
    '33333333-3333-4333-8333-333333333301', 'fr',
    'Sahel Pearl Cargo — Groupage Maritime & Aérien Afrique de l’Ouest',
    'Entrepôt contrôlé à Baiyun avec pesée contradictoire, groupage LCL/FCL vers Dakar, Abidjan, Lomé et Douala.',
    'Transitaire vérifié basé au hub logistique de Shijing (Baiyun). Réception fournisseurs, contrôle des colis, palettisation export, groupage maritime LCL/FCL et fret aérien hebdomadaire avec bordereaux photos.',
    'Bâtiment B-108, Centre de Fret Shijing Dadao, District de Baiyun, Guangzhou',
    ARRAY['Groupage LCL', 'Conteneur FCL', 'Fret aérien express', 'Entreposage'],
    'Sahel Pearl Cargo — Transitaire Guangzhou Baiyun | AfroLink',
    'Entrepôt logistique vérifié à Guangzhou Baiyun pour groupage LCL/FCL et fret aérien vers l’Afrique.',
    'published'
  ),
  (
    '33333333-3333-4333-8333-333333333301', 'en',
    'Sahel Pearl Cargo — West & Central Africa Sea/Air Consolidation',
    'Inspected Baiyun warehouse offering transparent CBM measurement and LCL/FCL consolidation to Dakar, Abidjan, Lomé and Douala.',
    'Verified logistics operator in Baiyun Shijing corridor providing supplier receiving, photo-verified CBM inspection, export consolidation, LCL/FCL sea freight and weekly air cargo.',
    'Unit B-108, Shijing Freight Hub, Baiyun District, Guangzhou',
    ARRAY['LCL Consolidation', 'FCL Shipping', 'Air Cargo', 'Warehousing'],
    'Sahel Pearl Cargo — Freight Forwarder Guangzhou Baiyun | AfroLink',
    'Inspected freight consolidation warehouse in Baiyun, Guangzhou serving West and Central Africa.',
    'published'
  ),
  (
    '33333333-3333-4333-8333-333333333302', 'fr',
    'Marché Canaan — Prêt-à-porter, Denim & Chaussures Export',
    'Centre de gros emblématique sur Guangyuan Xi Lu très fréquenté par les acheteurs africains pour les lots textiles et chaussures.',
    'Grand marché de gros du corridor Sanyuanli / Guangyuan Xi Lu regroupant des centaines de boutiques grossistes en prêt-à-porter, denim, maroquinerie légère et chaussures d’exportation.',
    '94 Guangyuan West Road, District de Yuexiu, Guangzhou',
    ARRAY['Prêt-à-porter', 'Denim', 'Lots de gros', 'Chaussures'],
    'Marché Canaan Guangzhou — Gros Textile & Chaussures | AfroLink',
    'Fiche localisée du Marché Canaan (Yuexiu, Guangzhou) avec adresse chinoise et repères métro.',
    'published'
  ),
  (
    '33333333-3333-4333-8333-333333333302', 'en',
    'Canaan Export Clothes Market — Apparel & Footwear Wholesale',
    'Landmark Guangyuan West Road wholesale plaza serving export buyers for ready-to-wear garments, denim and footwear.',
    'Major wholesale apparel and footwear hub in Yuexiu Sanyuanli corridor featuring multi-floor export suppliers, sample counters and direct bulk order desks.',
    '94 Guangyuan West Road, Yuexiu District, Guangzhou',
    ARRAY['Export Apparel', 'Denim', 'Bulk Lots', 'Footwear'],
    'Canaan Export Market Guangzhou — Apparel Wholesale | AfroLink',
    'Verified location guide for Canaan Export Clothes Wholesale Plaza in Yuexiu, Guangzhou.',
    'published'
  ),
  (
    '33333333-3333-4333-8333-333333333303', 'fr',
    'Kora Sourcing Foshan — Mobilier Hôtelier, Céramique & Contrôle Qualité',
    'Bureau d’achat basé à Lecong accompagnant les promoteurs immobiliers et hôteliers sur la vérification usine et le chargement conteneur.',
    'Cabinet de sourcing implanté au cœur de la Cité du Meuble de Lecong (Foshan). Sélection d’usines certifiées, négociation OEM, contrôle qualité avant embarquement et coordination conteneur.',
    'Bureau 904, Immeuble Chambre de Commerce, Avenue du Meuble, Lecong, Foshan',
    ARRAY['Sourcing mobilier', 'Matériaux BTP', 'Inspection avant embarquement', 'Consolidation'],
    'Kora Sourcing Foshan — Mobilier & Matériaux Lecong | AfroLink',
    'Agent de sourcing vérifié à Foshan Lecong pour mobilier hôtelier, céramique et inspection usine.',
    'published'
  ),
  (
    '33333333-3333-4333-8333-333333333303', 'en',
    'Kora Sourcing Foshan — Hospitality Furniture, Tiles & Pre-Shipment QC',
    'Lecong-based purchasing agency supporting hotel developers and importers with factory audits and container loading supervision.',
    'Dedicated sourcing and QC desk in Shunde Lecong Furniture Corridor providing supplier qualification, custom hospitality furniture procurement, ceramic tile audits and loading supervision.',
    'Suite 904, Chamber of Commerce Tower, Furniture Ave, Lecong, Foshan',
    ARRAY['Furniture Sourcing', 'Building Materials', 'Pre-shipment QC', 'Container Loading'],
    'Kora Sourcing Foshan — Furniture & Tiles Sourcing | AfroLink',
    'Verified sourcing and pre-shipment QC agency in Foshan Lecong Furniture City.',
    'published'
  ),
  (
    '33333333-3333-4333-8333-333333333304', 'fr',
    'LinguaBridge Pazhou — Interprètes FR/EN/Mandarin Salons & Visites d’Usines',
    'Équipe d’interprètes techniques disponibles à la journée pour la Foire de Canton, les marchés spécialisés et les audits d’usine dans le Guangdong.',
    'Interprètes commerciaux bilingues et trilingues basés à Pazhou pour l’accompagnement lors de la Foire de Canton, la prise de notes techniques et la négociation fournisseur.',
    'Tour Sud 1206, Zhongzhou Center, 1068 Xingang East Road, Haizhu, Guangzhou',
    ARRAY['Interprétation Mandarin-Français', 'Canton Fair', 'Visite usine Foshan'],
    'LinguaBridge Pazhou — Interprètes Foire de Canton | AfroLink',
    'Interprètes FR/EN/Mandarin à Guangzhou Pazhou pour salons professionnels et visites d’usines.',
    'published'
  ),
  (
    '33333333-3333-4333-8333-333333333304', 'en',
    'LinguaBridge Pazhou — FR/EN/Mandarin Trade Fair & Factory Interpreters',
    'On-demand technical interpreters for Canton Fair booths, wholesale markets, and Guangdong factory negotiations.',
    'Pazhou-based trade interpreters supporting French, English and Mandarin negotiations across Canton Fair complexes, wholesale markets and Pearl River Delta factories.',
    'South Tower 1206, Zhongzhou Center, 1068 Xingang East Rd, Haizhu, Guangzhou',
    ARRAY['Mandarin-French-English', 'Canton Fair', 'Factory Visits'],
    'LinguaBridge Pazhou — Canton Fair Interpreters | AfroLink',
    'Bilingual trade interpreters in Pazhou, Guangzhou for Canton Fair and factory visits.',
    'published'
  ),
  (
    '33333333-3333-4333-8333-333333333305', 'fr',
    'Horizon Business Hotel Xiaobei — Séjours Acheteurs & Wi-Fi Pro',
    'Hôtel d’affaires vérifié à deux minutes du métro Xiaobei avec réception multilingue et espace de tri d’échantillons.',
    'Établissement conçu pour les acheteurs en déplacement à Guangzhou : accès rapide aux marchés de Xiaobei et Sanyuanli, chambres calmes, impression documents et consigne sécurisée.',
    '308 Huanshi Middle Road, District de Yuexiu, Guangzhou',
    ARRAY['Hôtel d’affaires', 'Proche métro Xiaobei', 'Consigne échantillons'],
    'Horizon Business Hotel Xiaobei — Hébergement Pro | AfroLink',
    'Hôtel d’affaires vérifié à Yuexiu Xiaobei pour acheteurs internationaux à Guangzhou.',
    'published'
  ),
  (
    '33333333-3333-4333-8333-333333333305', 'en',
    'Horizon Business Hotel Xiaobei — Buyer Stays & Sample Storage',
    'Location-checked business hotel steps from Xiaobei Metro with multilingual front desk and sample storage.',
    'Business accommodation in Yuexiu tailored for international sourcing buyers, offering reliable workspace connectivity, luggage/sample holding and rapid transit to wholesale districts.',
    '308 Huanshi Middle Road, Yuexiu District, Guangzhou',
    ARRAY['Business Hotel', 'Near Xiaobei Metro', 'Sample Storage'],
    'Horizon Business Hotel Xiaobei — Guangzhou Stays | AfroLink',
    'Verified business hotel in Yuexiu Xiaobei, Guangzhou close to trade markets.',
    'published'
  ),
  (
    '33333333-3333-4333-8333-333333333306', 'fr',
    'Pazhou Trade Coworking — Bureaux Équipés & Salles de Négociation',
    'Bureaux privatifs et salles de réunion au Poly World Trade Center face au complexe de la Foire de Canton.',
    'Espaces professionnels louables à la journée ou au mois pour recevoir vos fournisseurs, inspecter des prototypes et organiser des réunions confidentielles pendant vos missions à Guangzhou.',
    'Suite 1608, Tour C, Poly World Trade Center, 1000 Xingang East Rd, Haizhu, Guangzhou',
    ARRAY['Bureau privatif', 'Salle de réunion', 'Domiciliation courte durée'],
    'Pazhou Trade Coworking — Bureaux Canton Fair | AfroLink',
    'Bureaux et salles de négociation vérifiés à Guangzhou Pazhou.',
    'published'
  ),
  (
    '33333333-3333-4333-8333-333333333306', 'en',
    'Pazhou Trade Coworking — Serviced Offices & Supplier Meeting Rooms',
    'Private day offices and supplier negotiation rooms at Poly World Trade Center adjacent to Canton Fair.',
    'Flexible offices, high-speed fiber rooms and sample presentation tables inside PWTC Tower C for buyers holding confidential supplier reviews in Pazhou.',
    'Suite 1608, Tower C, Poly World Trade Center, 1000 Xingang East Rd, Haizhu, Guangzhou',
    ARRAY['Private Office', 'Meeting Room', 'Canton Fair Access'],
    'Pazhou Trade Coworking — Offices in Guangzhou | AfroLink',
    'Verified business offices and meeting rooms in Haizhu Pazhou, Guangzhou.',
    'published'
  ),
  (
    '33333333-3333-4333-8333-333333333307', 'fr',
    'Table Teranga Xiaobei — Cuisine Africaine & Halal (Fiche Publique)',
    'Restaurant communautaire ouest-africain certifié halal au cœur de Baohan Zhijie, point de repère des acheteurs à Xiaobei.',
    'Fiche publique informative recensant un lieu de restauration apprécié des voyageurs d’affaires francophones et anglophones autour de Dengfeng / Xiaobei.',
    '2e étage, 22 Baohan Straight Street, Dengfeng, District de Yuexiu, Guangzhou',
    ARRAY['Cuisine ouest-africaine', 'Halal', 'Point de rencontre'],
    'Table Teranga Xiaobei — Restaurant Guangzhou | AfroLink',
    'Adresse et horaires indicatifs d’un restaurant africain et halal à Xiaobei, Guangzhou.',
    'published'
  ),
  (
    '33333333-3333-4333-8333-333333333307', 'en',
    'Table Teranga Xiaobei — West African & Halal Dining (Public Listing)',
    'Halal West African dining room on Baohan Straight Street frequented by visiting trade buyers in Xiaobei.',
    'Unclaimed public directory entry providing verified street location and Chinese taxi address for buyers visiting Xiaobei Dengfeng.',
    '2F, 22 Baohan Straight Street, Dengfeng, Yuexiu District, Guangzhou',
    ARRAY['West African Cuisine', 'Halal', 'Buyer Meetup Spot'],
    'Table Teranga Xiaobei — Guangzhou Dining | AfroLink',
    'Public location listing for West African halal dining in Xiaobei, Guangzhou.',
    'published'
  ),
  (
    '33333333-3333-4333-8333-333333333308', 'fr',
    'Pearl Delta Advisory Chancheng — Création d’Entité & Conformité Export',
    'Cabinet B2B à Foshan Chancheng spécialisé dans l’immatriculation d’entités commerciales, la fiscalité et la vérification de contrats.',
    'Accompagnement structuré pour bureaux de représentation, sociétés de négoce à Hong Kong ou en Chine continentale, ouverture comptable et conformité documentaire export.',
    'Bureau 1402, Tour A, Hongyu Guojin Building, 115 Jihua 4th Road, Chancheng, Foshan',
    ARRAY['Création de société', 'Comptabilité & fiscalité', 'Revue contractuelle'],
    'Pearl Delta Advisory Chancheng — Conseil Entreprise Foshan | AfroLink',
    'Services juridiques et comptables vérifiés à Foshan Chancheng pour importateurs.',
    'published'
  ),
  (
    '33333333-3333-4333-8333-333333333308', 'en',
    'Pearl Delta Advisory Chancheng — Entity Setup & Export Compliance',
    'Chancheng corporate advisory supporting foreign buyers with HK/Mainland entity setup, tax compliance and supplier contract checks.',
    'B2B administrative and compliance firm near Foshan ceramics corridor assisting international traders with representative office orientation, tax partners and trade documentation.',
    'Suite 1402, Tower A, Hongyu Guojin Building, 115 Jihua 4th Rd, Chancheng, Foshan',
    ARRAY['Company Setup', 'Accounting & Tax', 'Trade Compliance'],
    'Pearl Delta Advisory Chancheng — Foshan Business Support | AfroLink',
    'Verified corporate advisory and trade compliance firm in Chancheng, Foshan.',
    'published'
  )
ON CONFLICT (listing_id, locale) DO NOTHING;

INSERT INTO public.listing_aliases (id, listing_id, alias, transliteration, locale) VALUES
  ('66666666-6666-4666-8666-666666666601', '33333333-3333-4333-8333-333333333301', 'Sahel Cargo', 'Shijing Freight Hub', 'fr'),
  ('66666666-6666-4666-8666-666666666602', '33333333-3333-4333-8333-333333333301', '石井货运', 'Shijing Huoyun', 'zh-CN'),
  ('66666666-6666-4666-8666-666666666603', '33333333-3333-4333-8333-333333333302', 'Canaan', 'Jianan Market', 'en'),
  ('66666666-6666-4666-8666-666666666604', '33333333-3333-4333-8333-333333333302', '迦南服装城', 'Jianan Fuzhuangcheng', 'zh-CN'),
  ('66666666-6666-4666-8666-666666666605', '33333333-3333-4333-8333-333333333302', 'Sanyuanli Garments', 'Guangyuan Xi', 'en'),
  ('66666666-6666-4666-8666-666666666606', '33333333-3333-4333-8333-333333333303', 'Lecong Furniture', 'Louvre Foshan', 'en'),
  ('66666666-6666-4666-8666-666666666607', '33333333-3333-4333-8333-333333333303', '乐从家具城', 'Lecong Jiajucheng', 'zh-CN'),
  ('66666666-6666-4666-8666-666666666608', '33333333-3333-4333-8333-333333333304', 'Pazhou Canton Fair Interpreters', 'Zhongzhou Center', 'en'),
  ('66666666-6666-4666-8666-666666666609', '33333333-3333-4333-8333-333333333305', 'Xiaobei Metro Hotel', 'Huanshi Zhonglu', 'en'),
  ('66666666-6666-4666-8666-666666666610', '33333333-3333-4333-8333-333333333306', 'PWTC Coworking', 'Poly World Trade Center', 'en'),
  ('66666666-6666-4666-8666-666666666611', '33333333-3333-4333-8333-333333333307', 'Baohan Zhijie Halal', 'Dengfeng Teranga', 'fr'),
  ('66666666-6666-4666-8666-666666666612', '33333333-3333-4333-8333-333333333308', 'China Ceramics City Advisory', 'Jihua Lu Foshan', 'en')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.listing_contacts (id, listing_id, channel, contact_value, is_public, is_verified) VALUES
  ('77777777-7777-4777-8777-777777777701', '33333333-3333-4333-8333-333333333301', 'whatsapp', '+8613800138001', true, true),
  ('77777777-7777-4777-8777-777777777702', '33333333-3333-4333-8333-333333333301', 'wechat', 'sahelpearl_gz', true, true),
  ('77777777-7777-4777-8777-777777777703', '33333333-3333-4333-8333-333333333301', 'email', 'desk@sahelpearl.example', true, true),
  ('77777777-7777-4777-8777-777777777704', '33333333-3333-4333-8333-333333333302', 'phone', '+862086001100', true, true),
  ('77777777-7777-4777-8777-777777777705', '33333333-3333-4333-8333-333333333303', 'whatsapp', '+8613800138003', true, true),
  ('77777777-7777-4777-8777-777777777706', '33333333-3333-4333-8333-333333333303', 'wechat', 'kora_foshan_qc', true, true),
  ('77777777-7777-4777-8777-777777777707', '33333333-3333-4333-8333-333333333304', 'whatsapp', '+8613800138004', true, false),
  ('77777777-7777-4777-8777-777777777708', '33333333-3333-4333-8333-333333333304', 'wechat', 'linguabridge_pz', true, false),
  ('77777777-7777-4777-8777-777777777709', '33333333-3333-4333-8333-333333333305', 'phone', '+862083002200', true, true),
  ('77777777-7777-4777-8777-777777777710', '33333333-3333-4333-8333-333333333306', 'email', 'booking@pazhouhub.example', true, true),
  ('77777777-7777-4777-8777-777777777711', '33333333-3333-4333-8333-333333333307', 'phone', '+862083007700', true, false),
  ('77777777-7777-4777-8777-777777777712', '33333333-3333-4333-8333-333333333308', 'email', 'advisory@pearldelta.example', true, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.listing_hours (id, listing_id, day_of_week, opens_at, closes_at, is_closed, exception_note) VALUES
  -- 3301 Sahel Pearl Cargo (Mon-Sat 09:00-18:30, Sun closed)
  ('88888888-8888-4888-8888-888888880100', '33333333-3333-4333-8333-333333333301', 0, NULL, NULL, true, NULL),
  ('88888888-8888-4888-8888-888888880101', '33333333-3333-4333-8333-333333333301', 1, '09:00', '18:30', false, NULL),
  ('88888888-8888-4888-8888-888888880102', '33333333-3333-4333-8333-333333333301', 2, '09:00', '18:30', false, NULL),
  ('88888888-8888-4888-8888-888888880103', '33333333-3333-4333-8333-333333333301', 3, '09:00', '18:30', false, NULL),
  ('88888888-8888-4888-8888-888888880104', '33333333-3333-4333-8333-333333333301', 4, '09:00', '18:30', false, NULL),
  ('88888888-8888-4888-8888-888888880105', '33333333-3333-4333-8333-333333333301', 5, '09:00', '18:30', false, NULL),
  ('88888888-8888-4888-8888-888888880106', '33333333-3333-4333-8333-333333333301', 6, '09:30', '17:00', false, 'Réception sur rendez-vous le samedi'),
  -- 3302 Marché Canaan (Daily 09:30-18:00)
  ('88888888-8888-4888-8888-888888880200', '33333333-3333-4333-8333-333333333302', 0, '10:00', '17:30', false, NULL),
  ('88888888-8888-4888-8888-888888880201', '33333333-3333-4333-8333-333333333302', 1, '09:30', '18:00', false, NULL),
  ('88888888-8888-4888-8888-888888880202', '33333333-3333-4333-8333-333333333302', 2, '09:30', '18:00', false, NULL),
  ('88888888-8888-4888-8888-888888880203', '33333333-3333-4333-8333-333333333302', 3, '09:30', '18:00', false, NULL),
  ('88888888-8888-4888-8888-888888880204', '33333333-3333-4333-8333-333333333302', 4, '09:30', '18:00', false, NULL),
  ('88888888-8888-4888-8888-888888880205', '33333333-3333-4333-8333-333333333302', 5, '09:30', '18:00', false, NULL),
  ('88888888-8888-4888-8888-888888880206', '33333333-3333-4333-8333-333333333302', 6, '09:30', '18:00', false, NULL),
  -- 3303 Kora Sourcing Foshan (Mon-Sat 09:00-18:00, Sun closed)
  ('88888888-8888-4888-8888-888888880300', '33333333-3333-4333-8333-333333333303', 0, NULL, NULL, true, NULL),
  ('88888888-8888-4888-8888-888888880301', '33333333-3333-4333-8333-333333333303', 1, '09:00', '18:00', false, NULL),
  ('88888888-8888-4888-8888-888888880302', '33333333-3333-4333-8333-333333333303', 2, '09:00', '18:00', false, NULL),
  ('88888888-8888-4888-8888-888888880303', '33333333-3333-4333-8333-333333333303', 3, '09:00', '18:00', false, NULL),
  ('88888888-8888-4888-8888-888888880304', '33333333-3333-4333-8333-333333333303', 4, '09:00', '18:00', false, NULL),
  ('88888888-8888-4888-8888-888888880305', '33333333-3333-4333-8333-333333333303', 5, '09:00', '18:00', false, NULL),
  ('88888888-8888-4888-8888-888888880306', '33333333-3333-4333-8333-333333333303', 6, '10:00', '16:30', false, NULL),
  -- 3304 LinguaBridge Pazhou (Mon-Sat 08:30-18:00, Sun on-demand)
  ('88888888-8888-4888-8888-888888880400', '33333333-3333-4333-8333-333333333304', 0, NULL, NULL, true, 'Disponible durant Canton Fair'),
  ('88888888-8888-4888-8888-888888880401', '33333333-3333-4333-8333-333333333304', 1, '08:30', '18:00', false, NULL),
  ('88888888-8888-4888-8888-888888880402', '33333333-3333-4333-8333-333333333304', 2, '08:30', '18:00', false, NULL),
  ('88888888-8888-4888-8888-888888880403', '33333333-3333-4333-8333-333333333304', 3, '08:30', '18:00', false, NULL),
  ('88888888-8888-4888-8888-888888880404', '33333333-3333-4333-8333-333333333304', 4, '08:30', '18:00', false, NULL),
  ('88888888-8888-4888-8888-888888880405', '33333333-3333-4333-8333-333333333304', 5, '08:30', '18:00', false, NULL),
  ('88888888-8888-4888-8888-888888880406', '33333333-3333-4333-8333-333333333304', 6, '09:00', '17:00', false, NULL),
  -- 3305 Horizon Hotel (24/7 reception)
  ('88888888-8888-4888-8888-888888880500', '33333333-3333-4333-8333-333333333305', 0, '00:00', '23:59', false, NULL),
  ('88888888-8888-4888-8888-888888880501', '33333333-3333-4333-8333-333333333305', 1, '00:00', '23:59', false, NULL),
  ('88888888-8888-4888-8888-888888880502', '33333333-3333-4333-8333-333333333305', 2, '00:00', '23:59', false, NULL),
  ('88888888-8888-4888-8888-888888880503', '33333333-3333-4333-8333-333333333305', 3, '00:00', '23:59', false, NULL),
  ('88888888-8888-4888-8888-888888880504', '33333333-3333-4333-8333-333333333305', 4, '00:00', '23:59', false, NULL),
  ('88888888-8888-4888-8888-888888880505', '33333333-3333-4333-8333-333333333305', 5, '00:00', '23:59', false, NULL),
  ('88888888-8888-4888-8888-888888880506', '33333333-3333-4333-8333-333333333305', 6, '00:00', '23:59', false, NULL),
  -- 3306 Pazhou Coworking (Mon-Fri 08:30-19:30, Sat 09:30-17:30, Sun closed)
  ('88888888-8888-4888-8888-888888880600', '33333333-3333-4333-8333-333333333306', 0, NULL, NULL, true, NULL),
  ('88888888-8888-4888-8888-888888880601', '33333333-3333-4333-8333-333333333306', 1, '08:30', '19:30', false, NULL),
  ('88888888-8888-4888-8888-888888880602', '33333333-3333-4333-8333-333333333306', 2, '08:30', '19:30', false, NULL),
  ('88888888-8888-4888-8888-888888880603', '33333333-3333-4333-8333-333333333306', 3, '08:30', '19:30', false, NULL),
  ('88888888-8888-4888-8888-888888880604', '33333333-3333-4333-8333-333333333306', 4, '08:30', '19:30', false, NULL),
  ('88888888-8888-4888-8888-888888880605', '33333333-3333-4333-8333-333333333306', 5, '08:30', '19:30', false, NULL),
  ('88888888-8888-4888-8888-888888880606', '33333333-3333-4333-8333-333333333306', 6, '09:30', '17:30', false, NULL),
  -- 3307 Table Teranga (Daily 11:30-22:30)
  ('88888888-8888-4888-8888-888888880700', '33333333-3333-4333-8333-333333333307', 0, '12:00', '22:00', false, NULL),
  ('88888888-8888-4888-8888-888888880701', '33333333-3333-4333-8333-333333333307', 1, '11:30', '22:30', false, NULL),
  ('88888888-8888-4888-8888-888888880702', '33333333-3333-4333-8333-333333333307', 2, '11:30', '22:30', false, NULL),
  ('88888888-8888-4888-8888-888888880703', '33333333-3333-4333-8333-333333333307', 3, '11:30', '22:30', false, NULL),
  ('88888888-8888-4888-8888-888888880704', '33333333-3333-4333-8333-333333333307', 4, '11:30', '22:30', false, NULL),
  ('88888888-8888-4888-8888-888888880705', '33333333-3333-4333-8333-333333333307', 5, '11:30', '22:30', false, NULL),
  ('88888888-8888-4888-8888-888888880706', '33333333-3333-4333-8333-333333333307', 6, '11:30', '22:30', false, NULL),
  -- 3308 Pearl Delta Advisory (Mon-Fri 09:00-18:00, Sat-Sun closed)
  ('88888888-8888-4888-8888-888888880800', '33333333-3333-4333-8333-333333333308', 0, NULL, NULL, true, NULL),
  ('88888888-8888-4888-8888-888888880801', '33333333-3333-4333-8333-333333333308', 1, '09:00', '18:00', false, NULL),
  ('88888888-8888-4888-8888-888888880802', '33333333-3333-4333-8333-333333333308', 2, '09:00', '18:00', false, NULL),
  ('88888888-8888-4888-8888-888888880803', '33333333-3333-4333-8333-333333333308', 3, '09:00', '18:00', false, NULL),
  ('88888888-8888-4888-8888-888888880804', '33333333-3333-4333-8333-333333333308', 4, '09:00', '18:00', false, NULL),
  ('88888888-8888-4888-8888-888888880805', '33333333-3333-4333-8333-333333333308', 5, '09:00', '18:00', false, NULL),
  ('88888888-8888-4888-8888-888888880806', '33333333-3333-4333-8333-333333333308', 6, NULL, NULL, true, NULL)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.trust_signals (listing_id, signal_key, source, observation_window, published_value) VALUES
  ('33333333-3333-4333-8333-333333333301', 'on_site_check_year', 'afrolink_field_audit', '2026', '2026'),
  ('33333333-3333-4333-8333-333333333301', 'median_first_reply_hours', 'platform_telemetry', '90d', '2.4'),
  ('33333333-3333-4333-8333-333333333301', 'verified_interactions_90d', 'platform_telemetry', '90d', '18'),
  ('33333333-3333-4333-8333-333333333302', 'on_site_check_year', 'afrolink_field_audit', '2026', '2026'),
  ('33333333-3333-4333-8333-333333333303', 'median_first_reply_hours', 'platform_telemetry', '90d', '3.5'),
  ('33333333-3333-4333-8333-333333333303', 'verified_interactions_90d', 'platform_telemetry', '90d', '11'),
  ('33333333-3333-4333-8333-333333333305', 'on_site_check_year', 'afrolink_field_audit', '2026', '2026'),
  ('33333333-3333-4333-8333-333333333306', 'on_site_check_year', 'afrolink_field_audit', '2026', '2026')
ON CONFLICT (listing_id, signal_key) DO NOTHING;

INSERT INTO public.guides (
  id, slug, city_code, author_id, reviewer_id, status, is_sponsored, version, last_checked_at, expires_at, published_at
) VALUES
  (
    '99999999-9999-4999-8999-999999999901',
    'guangzhou-wholesale-markets-and-freight-corridor',
    'guangzhou',
    NULL,
    NULL,
    'published',
    false,
    1,
    '2026-11-01T09:00:00.000Z',
    '2027-12-31T00:00:00.000Z',
    '2026-11-01T09:00:00.000Z'
  ),
  (
    '99999999-9999-4999-8999-999999999902',
    'foshan-lecong-furniture-sourcing-checklist',
    'foshan',
    NULL,
    NULL,
    'published',
    false,
    1,
    '2026-11-01T09:00:00.000Z',
    '2027-12-31T00:00:00.000Z',
    '2026-11-01T09:00:00.000Z'
  )
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.guide_translations (
  guide_id, locale, title, excerpt, body_mdx, seo_title, seo_description, related_listing_ids, translation_status
) VALUES
  (
    '99999999-9999-4999-8999-999999999901',
    'fr',
    'Guangzhou : relier les marchés de Yuexiu au fret de Baiyun sans perte de temps',
    'Itinéraire vérifié entre Canaan/Sanyuanli et les entrepôts de groupage de Shijing pour sécuriser la réception et la pesée.',
    E'## Préparer votre journée d’achat\n\nCommencez le matin sur Guangyuan Xi Lu (Marché Canaan) avec vos fiches techniques et demandez systématiquement le volume estimé en CBM.\n\n## Sécuriser l’entreposage à Baiyun\n\nAvant tout dépôt en entrepôt à Shijing, exigez un bordereau photo horodaté et vérifiez les frais de consolidation.',
    'Guide Marchés & Fret Guangzhou — Yuexiu à Baiyun | AfroLink',
    'Comment organiser vos achats entre Yuexiu et les transitaires vérifiés de Guangzhou Baiyun.',
    ARRAY['33333333-3333-4333-8333-333333333301'::uuid, '33333333-3333-4333-8333-333333333302'::uuid],
    'published'
  ),
  (
    '99999999-9999-4999-8999-999999999901',
    'en',
    'Guangzhou Sourcing Route: Connecting Yuexiu Markets to Baiyun Freight',
    'Practical workflow from Canaan/Sanyuanli wholesale plazas to inspected Shijing consolidation warehouses.',
    E'## Morning Market Walks\n\nStart early along Guangyuan West Road (Canaan Export Market) with sample specs and confirm carton dimensions.\n\n## Verified Warehouse Receiving\n\nBefore delivering cargo to Baiyun Shijing, request stamped receiving receipts and independent CBM measurements.',
    'Guangzhou Wholesale & Freight Corridor Guide | AfroLink',
    'Step-by-step field guide linking Yuexiu wholesale markets to verified Baiyun freight forwarders.',
    ARRAY['33333333-3333-4333-8333-333333333301'::uuid, '33333333-3333-4333-8333-333333333302'::uuid],
    'published'
  ),
  (
    '99999999-9999-4999-8999-999999999902',
    'fr',
    'Foshan Lecong & Chancheng : checklist achat mobilier et matériaux',
    'Contrôles essentiels avant paiement d’acompte dans les showrooms de Lecong et les zones céramiques de Chancheng.',
    E'## Vérifier l’entité derrière le showroom\n\nDistinguez les showrooms commerciaux des usines réelles en exigeant une inspection physique et des photos de ligne de production.\n\n## Supervision avant embarquement\n\nPlanifiez un contrôle qualité avant fermeture du conteneur pour éviter les substitutions de matériaux.',
    'Guide Achat Mobilier & Céramique Foshan Lecong | AfroLink',
    'Checklist terrain pour sourcer mobilier et matériaux de construction à Foshan Lecong et Chancheng.',
    ARRAY['33333333-3333-4333-8333-333333333303'::uuid, '33333333-3333-4333-8333-333333333308'::uuid],
    'published'
  ),
  (
    '99999999-9999-4999-8999-999999999902',
    'en',
    'Foshan Lecong & Chancheng: Furniture & Building Materials Sourcing Checklist',
    'Essential verification steps before wiring deposits across Lecong furniture showrooms and Chancheng ceramic hubs.',
    E'## Showroom vs. Factory Verification\n\nConfirm whether a showroom operates its own manufacturing line and verify legal entity registration before deposit.\n\n## Pre-Shipment Container Audit\n\nSchedule on-site QC and container loading supervision to protect finishing specs and packaging.',
    'Foshan Lecong Furniture & Tiles Sourcing Guide | AfroLink',
    'Field checklist for hospitality furniture and ceramic tile procurement in Foshan.',
    ARRAY['33333333-3333-4333-8333-333333333303'::uuid, '33333333-3333-4333-8333-333333333308'::uuid],
    'published'
  )
ON CONFLICT (guide_id, locale) DO NOTHING;
