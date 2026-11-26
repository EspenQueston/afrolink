# ADR-0001 : Monolithe Modulaire, Frontières `service_role` et Politiques RLS Obligatoires

- **Statut** : Accepté
- **Date** : 2026-11-26

## Contexte
AfroLink doit livrer simultanément une application mobile React Native (Expo), un site Web/PWA indexable (Next.js) et un back-office d'opérations (Next.js) avec une équipe resserrée, tout en manipulant des preuves de vérification KYB et des prospects commerciaux consentis.

## Décision
1. **Monolithe modulaire TypeScript** (`pnpm` + `Turborepo`) plutôt que microservices : les domaines sont isolés dans `packages/*` et `supabase/migrations/*`, déployables sans surcoût d'orchestration.
2. **Interdiction absolue de `SUPABASE_SERVICE_ROLE_KEY` côté client** : `@afrolink/database` appelle `assertServerRuntime()` au chargement et le workflow CI échoue si la chaîne `SUPABASE_SERVICE_ROLE_KEY` apparaît dans `apps/mobile`, `packages/api-client`, `packages/ui-web` ou `packages/ui-mobile`.
3. **RLS universel (`ENABLE` + `FORCE ROW LEVEL SECURITY`)** : chacune des tables `public.*` active le RLS dès sa création et est vérifiée par un test unitaire d'invariants SQL ainsi qu'une suite `pgTAP` (`supabase/tests/rls_authorization.test.sql`).
4. **Registre immuable pour les crédits et l'audit** : `credit_ledger` et `audit_logs` révoquent `UPDATE`, `DELETE` et `TRUNCATE`, et toute mutation d'écriture exige un en-tête `Idempotency-Key`.
