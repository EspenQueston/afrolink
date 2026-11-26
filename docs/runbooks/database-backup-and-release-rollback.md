# Runbook : Sauvegarde Base de Données, Migration & Rollback de Publication

## 1. Objectifs Continuité MVP
- **Disponibilité cible** : 99,5 % mensuel hors maintenance annoncée.
- **RPO / RTO MVP** : RPO 24h (4h sur données commerciales critiques en cible), RTO 8h (2h après industrialisation).

## 2. Procédure Avant Migration SQL Sensible
1. Vérifier que les tests d'invariants SQL (`pnpm test`) et `supabase test db` passent intégralement en `staging`.
2. Déclencher un snapshot manuel PostgreSQL avant exécution des migrations `supabase db push`.
3. Ne jamais supprimer une colonne utilisée par une version mobile `production` active : appliquer le patron **Expand -> Migrate -> Contract** sur deux cycles de release.

## 3. Rollback Web / Admin (Vercel / Next.js)
1. Promouvoir instantanément le déploiement précédent validé dans Vercel.
2. Vérifier `/api/v1/catalog/listings` et les journaux d'erreurs Sentry.

## 4. Rollback Mobile (Expo EAS Update)
1. **Changement JS/UI uniquement** (compatible `runtimeVersion`) : republier le groupe de mise à jour précédent sur le canal `production` via `eas update:republish`.
2. **Changement natif** : ne jamais pousser par OTA ; soumettre un correctif binaire incrémentant la version applicative.
