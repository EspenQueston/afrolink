# Runbook : Sauvegarde Base de Données, Migration & Rollback de Publication

## 1. Objectifs Continuité MVP
- **Disponibilité cible** : 99,5 % mensuel hors maintenance annoncée.
- **RPO / RTO MVP** : RPO 24h (4h sur données commerciales critiques en cible), RTO 8h (2h après industrialisation).
- **Intégrité vérifiée** : Chaque sauvegarde génère un manifeste `manifest.json` signé par empreintes SHA-256 (manifeste global, artefact brut + fichier `.sha256`, empreintes et comptages par table).

## 2. Procédure Avant Migration SQL Sensible
1. Vérifier que les tests d'invariants SQL (`pnpm test`) et `supabase test db` passent intégralement en `staging`.
2. Déclencher une sauvegarde vérifiée avant exécution des migrations `supabase db push` :
   - **Production / Staging (PostgreSQL)** :
     ```bash
     DATABASE_URL="postgresql://..." pnpm db:backup -- --out ./backups --mode pg --label pre-0008
     ```
   - **Environnement local / CI sans moteur Postgres** :
     ```bash
     pnpm db:backup -- --out ./backups --mode snapshot --label pre-0008
     ```
3. Ne jamais supprimer une colonne utilisée par une version mobile `production` active : appliquer le patron **Expand -> Migrate -> Contract** sur deux cycles de release.

## 3. Restauration & Contrôle d'Intégrité
1. Vérifier l'intégrité d'un artefact sans modifier la cible (`--dry-run`) :
   ```bash
   node scripts/db-restore.mjs --in ./backups/afrolink-backup-<timestamp>-<mode> --dry-run
   ```
2. Exécuter la restauration complète avec re-vérification post-restauration des tables et comptages :
   - PostgreSQL :
     ```bash
     node scripts/db-restore.mjs --in ./backups/afrolink-backup-<timestamp>-pg --target "$DATABASE_URL"
     ```
   - Snapshot JSON déterministe :
     ```bash
     node scripts/db-restore.mjs --in ./backups/afrolink-backup-<timestamp>-snapshot --target ./state.json
     ```
3. En cas d'altération d'un seul octet du manifeste ou de l'artefact, `db-restore.mjs` échoue en mode *fail-closed* (code de sortie `1`) avant toute écriture sur la cible.

## 4. Rollback Base de Données (Migration ou Snapshot)
1. **Rollback vers un snapshot pré-migration vérifié** :
   ```bash
   node scripts/db-rollback.mjs --to ./backups/afrolink-backup-<timestamp>-snapshot --target ./state.json --verify
   ```
2. **Vérification & rollback de version de migration** (ex. `0008` -> `0007`) :
   ```bash
   node scripts/db-rollback.mjs --to 0007 --verify
   ```
   En mode PostgreSQL live (`--target "$DATABASE_URL"`), le script exige la présence des scripts SQL inverses dans `supabase/rollbacks/` pour chaque migration annulée et les exécute dans une transaction atomique unique (`BEGIN; ... COMMIT;`).

## 5. Rollback Web / Admin (Vercel / Next.js)
1. Promouvoir instantanément le déploiement précédent validé dans Vercel.
2. Vérifier `/api/v1/catalog/listings` et les journaux d'erreurs Sentry.

## 6. Rollback Mobile (Expo EAS Update)
1. **Changement JS/UI uniquement** (compatible `runtimeVersion`) : republier le groupe de mise à jour précédent sur le canal `production` via `eas update:republish`.
2. **Changement natif** : ne jamais pousser par OTA ; soumettre un correctif binaire incrémentant la version applicative.

## 7. Vérification Automatisée Reproductible
La suite `scripts/db-continuity.test.ts` (exécutée via `pnpm test`) vérifie automatiquement en CLI réelle :
- Sauvegarde -> mutation/suppression -> restauration bit-à-bit.
- Détection d'altération sur `snapshot.json` et `manifest.json` sans corruption de la cible.
- Rollback snapshot (`v2 -> v1`), rollback migration (`0008 -> 0007`) et rejet d'une cible invalide (`9999`).
- Rejet *fail-closed* de `--mode pg` sans `DATABASE_URL` ou `pg_dump`.
