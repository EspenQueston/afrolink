# AfroLink — Monorepo TypeScript (Guangzhou & Foshan)

Plateforme de découverte locale vérifiée, de confiance graduée et de mise en relation B2B qualifiée pour le corridor **Guangzhou–Foshan**.

## Architecture du dépôt

```text
afrolink/
├── apps/
│   ├── mobile/          # React Native + Expo SDK 53 + Expo Router
│   ├── web/             # Next.js 15 App Router (Site public multilingue SEO + PWA + API v1)
│   └── admin/           # Next.js 15 App Router (Back-office RBAC / KYB / Modération / Audit)
├── packages/
│   ├── config/          # tsconfig stricts, jetons de design et garde-fous d'environnement
│   ├── utils/           # Géodésie Chine (WGS-84 <-> GCJ-02), idempotence, anonymisation PIPL
│   ├── i18n/            # Dictionnaires versionnés FR/EN (prêts pour PT/ZH-CN) et fallback explicite
│   ├── schemas/         # Contrats Zod partagés (catalogue, demandes qualifiées, KYB, avis)
│   ├── domain/          # Règles de confiance, automate des prospects, adaptateur carte & JSON-LD
│   ├── observability/   # Journalisation structurée pseudonymisée et analytics conformes PIPL
│   ├── auth/            # Matrice Rôles/Permissions (RBAC + exigence MFA AAL2) & client Supabase
│   ├── api-client/      # Client HTTP typé avec Idempotency-Key obligatoire + TanStack Query
│   ├── database/        # Schéma Drizzle ORM, services serveur exclusifs & référentiel pilote
│   ├── ui-web/          # Composants Web/Admin accessibles (WCAG 2.2 AA)
│   └── ui-mobile/       # Composants natifs React Native accessibles (cibles >= 44px)
├── supabase/
│   ├── migrations/      # 0001..0007 : PostGIS, FTS/pg_trgm, RLS intégral, registre immuable
│   ├── seed.sql         # Référentiel initial Guangzhou & Foshan
│   └── tests/           # Tests pgTAP d'autorisation Row Level Security
└── docs/                # ADR, contrat OpenAPI et runbooks d'exploitation
```

## Démarrage rapide

1. Copier `.env.example` vers `.env` et renseigner les variables locales si vous démarrez Supabase local.
2. Installer les dépendances :
   ```bash
   pnpm install
   ```
3. Vérifier les types, exécuter les tests unitaires / invariants SQL et compiler les applications :
   ```bash
   pnpm typecheck
   pnpm test
   pnpm --filter @afrolink/web --filter @afrolink/admin build
   ```
4. Lancer le développement :
   - Web public : `pnpm --filter @afrolink/web dev` (`http://localhost:3000`)
   - Back-office Admin : `pnpm --filter @afrolink/admin dev` (`http://localhost:3001`)
   - Mobile Expo : `pnpm --filter @afrolink/mobile dev`
