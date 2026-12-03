# Guide de sécurité — Bootstrap & Cycle de vie du Back-Office AfroLink

## 1. Principes stricts
- **Aucune inscription publique** sur le Back-Office (aucune page `/setup` ni `/auth/sign-up`).
- **Aucun compte ni mot de passe admin dans Git**.
- **MFA TOTP (`aal2`) obligatoire dès la 1re connexion** sur le Back-Office (`apps/admin/app/api/admin/auth/mfa/enroll/route.ts`).
- **Protection « Dernier Admin »** appliquée à deux niveaux :
  1. API serveur (`POST /api/admin/roles` → `HTTP 409 LAST_ADMIN_PROTECTED`).
  2. Triggers Postgres (`supabase/migrations/0012_last_admin_guardrail.sql` sur `public.user_roles` et `public.profiles`).

---

## 2. Nommer le 1er Administrateur (Bootstrap hors-bande)

1. Le fondateur crée son compte nominatif normalement via `/fr/auth/sign-up` (ou depuis **Supabase Dashboard → Authentication → Users**).
2. Exécuter le script d’infrastructure pour générer le SQL audité ou l’appliquer directement :

```bash
# Option A : générer le SQL à coller dans Supabase SQL Editor (aucune clé locale requise)
pnpm admin:bootstrap -- --email fondateur@afrolink.com --sql-only

# Option B : appliquer directement via SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY
pnpm admin:bootstrap -- --email fondateur@afrolink.com
```

3. Se connecter sur le Back-Office (`/auth/sign-in`) : le QR code TOTP s’affiche automatiquement pour passer en `aal2`.
4. **Recommandé immédiatement après** : créer un **2e compte admin de secours (« Break-Glass »)** avec `--allow-additional`, conserver sa clé TOTP hors-ligne, et ne jamais l’utiliser au quotidien.

---

## 3. Recruter et gérer l’équipe (Moindre privilège)

1. Le collaborateur crée son compte nominatif (e-mail professionnel + mot de passe fort + téléphone).
2. Un `admin` en **`aal2`** ouvre `/audit` dans le Back-Office et attribue **uniquement le rôle nécessaire** :
   - `editor` : catalogue et guides éditoriaux
   - `verifier` : vérification KYB et justificatifs privés (URLs signées ≤ 120 s)
   - `moderator` : avis vérifiés et signalements
   - `sales` : leads qualifiés et crédits B2B
3. Pour un accès temporaire (consultant, stagiaire), renseigner la date **`expiresAt`**.
4. **Départ d’un membre** : choisir l’action **« Départ (Révoquer + Bloquer) »** (`action: "offboard"`). Cela révoque tous les rôles staff, passe `is_blocked = true`, invalide le cache serveur (`forgetActorDirectory`) et écrit une entrée immuable `rbac.staff_offboarded` dans `public.audit_logs`.
