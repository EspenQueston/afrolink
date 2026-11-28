# ADR-0003 : Stratégie backend — Supabase pour le MVP et le pilote, NestJS ajouté au besoin

- **Statut** : Accepté
- **Date** : 2026-11-28
- **Références** : `docs/product/CAHIER_DES_CHARGES.md` (§7, §8, §14.2, §14.3, §21, §23, §26 et addendum « Recommandation finale de stack »)

## Contexte
Le cahier des charges (§7, §8, §26) retient **Supabase** comme socle backend du MVP. L'addendum « Recommandation finale de stack » propose ensuite une **API NestJS (`apps/api`)** entre les applications et PostgreSQL, avec Redis/BullMQ et un stockage compatible S3, Supabase devenant optionnel.

État du dépôt au 2026-11-28 :
- Le MVP Phase 2 est construit sur Supabase (PostgreSQL + PostGIS, RLS, Auth, Storage), avec des Route Handlers Next.js (`/api/v1/*`, `/api/admin/*`).
- La logique métier vit dans des packages partagés (`@afrolink/domain`, `schemas`, `database`, `auth`) ; les Route Handlers sont fins (~15 à 40 lignes).
- Typecheck, lint, tests unitaires, 230 tests E2E, builds web/admin et 83 tests pgTAP passent.

Contraintes :
- Supabase Cloud ne propose pas de région en Chine continentale ; l'accès à `*.supabase.co` depuis la Chine peut être lent ou bloqué, et la PIPL peut imposer une localisation des données (§14.2). Vercel présente la même limite.
- Le choix de l'hébergement en Chine est un jalon go/no-go de la Phase 0 (§14.3) qui exige un avis juridique et un test réseau sur place.
- Le cahier des charges cite le surdimensionnement technique comme risque (§23) et privilégie un monolithe modulaire (§7.2).

## Décision
1. **Conserver Supabase pour le MVP et le pilote.** Pas de réécriture vers NestJS avant le pilote : elle coûterait environ 35 à 55 jours-personnes (§21) sans gain fonctionnel pour les utilisateurs.
2. **Frontière client/backend stricte.** Les clients (application mobile, code navigateur web/admin, packages `ui-web`, `ui-mobile`, `api-client`) communiquent **uniquement** avec l'API AfroLink (`/api/v1/*`, `/api/admin/*`). Ils n'importent jamais de SDK Supabase, ni `@afrolink/database`, ni `@afrolink/auth` à l'exécution, et ne contiennent aucune URL `*.supabase.co`. Ainsi, le backend ou son hébergement peut changer sans publier de nouveaux clients. Cette règle est vérifiée en CI par `scripts/client-boundary.test.ts`.
3. **Ajouter `apps/api` (NestJS) uniquement au premier besoin réel**, à côté de Supabase et non à sa place. Déclencheurs prévus :
   - passerelle de notifications push (APNs, FCM, fournisseur chinois) ;
   - tâches asynchrones et planifiées (expiration des demandes, relances, renouvellement des vérifications, rapports) avec Redis/BullMQ ;
   - intégrations externes à webhooks signés (e-mail transactionnel, facturation).
   Lorsqu'il sera ajouté, le service réutilisera les packages partagés existants (domaine, schémas, dépôts) au lieu de dupliquer la logique.
4. **Décider de l'hébergement après l'audit Phase 0** (avis PIPL + test réseau Guangzhou/Foshan). Trois options seront comparées dans un ADR dédié :
   - Supabase Cloud (région hors Chine) avec mécanisme de transfert validé ;
   - Supabase auto-hébergé sur un cloud chinois (Alibaba Cloud, Tencent Cloud) ;
   - API NestJS sur PostgreSQL/PostGIS géré en Chine, avec authentification et stockage remplacés.

## Conséquences
- **Positives** : le pilote n'est pas retardé ; la sécurité en profondeur (RLS + contrôles serveur) est conservée ; la migration future se limite à ré-héberger des Route Handlers fins, la logique restant dans les packages partagés.
- **Négatives** : les tâches asynchrones et les notifications push n'ont pas encore de service dédié ; la dépendance à Supabase Auth/Storage subsiste jusqu'à la décision d'hébergement.
- **Suivi** : toute nouvelle fonctionnalité doit passer par l'API AfroLink ; la règle de frontière fait échouer la CI en cas de violation. La décision d'hébergement Chine fera l'objet d'un ADR distinct après l'audit Phase 0.
