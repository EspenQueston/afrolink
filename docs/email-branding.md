# AfroLink — Personnalisation des e-mails d'authentification

Les 5 modèles HTML bilingues (FR/EN) respectant l'identité AfroLink (`#064E3B`, `#F59E0B`, `#FFFFFF`, `#F3F5EE`, `#0B1F17`) sont stockés dans `supabase/templates/` :

- `supabase/templates/confirmation.html` — Confirmation d'inscription (`type=email`)
- `supabase/templates/recovery.html` — Réinitialisation de mot de passe (`type=recovery`)
- `supabase/templates/email_change.html` — Changement d'adresse e-mail (`type=email_change`)
- `supabase/templates/magic_link.html` — Lien de connexion (`type=magiclink`)
- `supabase/templates/invite.html` — Invitation collaborateur/partenaire (`type=invite`)

## Appliquer sur Supabase Cloud (`ydrdrbovovvhigbbxwqt`)

### Option 1 — En 1 commande via Management API (recommandé)

1. Créez un Personal Access Token sur <https://supabase.com/dashboard/account/tokens>.
2. Lancez depuis la racine du repo :

```powershell
$env:SUPABASE_ACCESS_TOKEN="sbp_..."
pnpm auth:push-emails
```

Cela déploie automatiquement les 5 templates HTML, les objets d'e-mail AfroLink, le `Site URL` (`http://localhost:3100`) et la liste des `Redirect URLs` (`http://localhost:3100/**`, `http://localhost:3101/**`, `afrolink://**`).

### Option 2 — Manuellement dans Supabase Dashboard

1. Ouvrez **Authentication → URL Configuration** :
   - **Site URL** : `http://localhost:3100` (ou votre domaine de production `https://afrolink.com`)
   - **Redirect URLs** : `http://localhost:3100/**`, `http://localhost:3101/**`, `afrolink://**`
2. Ouvrez **Authentication → Email Templates** et copiez le contenu de chaque fichier `supabase/templates/*.html` dans l'onglet correspondant (`Confirm signup`, `Reset password`, `Change email address`, `Magic Link`, `Invite user`).

## Remplacer l'expéditeur `Supabase Auth <noreply@mail.app.supabase.io>`

Par défaut, l'envoi intégré de Supabase impose toujours l'adresse expéditeur `noreply@mail.app.supabase.io`. Pour envoyer depuis `AfroLink <no-reply@afrolink.com>` :

1. Ouvrez **Project Settings → Authentication → SMTP Settings** (ou **Authentication → Notifications → SMTP**).
2. Activez **Enable Custom SMTP** avec un fournisseur transactionnel (ex. Resend, Postmark ou Brevo) et votre domaine SPF/DKIM vérifié :
   - **Sender name** : `AfroLink`
   - **Sender email** : `no-reply@afrolink.com`
