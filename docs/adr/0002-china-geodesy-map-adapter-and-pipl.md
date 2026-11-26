# ADR-0002 : Géodésie Chine Continentale (WGS-84 / GCJ-02), Adaptateur Cartographique & PIPL

- **Statut** : Accepté
- **Date** : 2026-11-26

## Contexte
Le corridor pilote **Guangzhou–Foshan** impose deux contraintes propres à la Chine continentale :
1. Les fournisseurs cartographiques locaux autorisés (Amap/Gaode, Tencent) utilisent le référentiel **GCJ-02**, décalé de 300 à 500 m par rapport au GPS standard **WGS-84**.
2. La loi **PIPL** encadre strictement la minimisation des données personnelles et les transferts hors de Chine (articles 38 et 39).

## Décision
1. **Vérité canonique PostGIS en WGS-84 (`geography(Point, 4326)`) + colonnes `gcj02_lat`/`gcj02_lng`** : les recherches de proximité utilisent l'index GiST PostGIS, tandis que `@afrolink/domain` (`resolveMapDisplayCoordinates` et `buildExternalMapLinks`) sélectionne automatiquement `GCJ-02` pour Amap/Apple Plans en Chine et `WGS-84` hors Chine.
2. **Minimisation PIPL dès la conception** :
   - Aucun passeport ni pièce d'identité n'est demandé ni stocké sur `public.profiles`.
   - Les preuves KYB partenaires résident dans le bucket privé `partner-kyb-private` accessible uniquement aux rôles `verifier` et `admin` (avec MFA `aal2`) via URL signée courte.
   - Les analytics (`buildSafeAnalyticsEvent`) et journaux (`createStructuredLogger`) pseudonymisent `user_id`, tronquent l'IP (`/24` ou `/48`) et excluent tout texte libre ou numéro complet.
