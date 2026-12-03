# AfroLink — Personnalisation des e-mails d'authentification

Les 5 modèles HTML bilingues (FR/EN) respectant l'identité AfroLink (`#064E3B`, `#F59E0B`, `#FFFFFF`, `#F3F5EE`, `#0B1F17`) sont stockés dans `supabase/templates/` :

- `supabase/templates/confirmation.html` — Confirmation d'inscription (`type=email`)
- `supabase/templates/recovery.html` — Réinitialisation de mot de passe (`type=recovery`)
- `supabase/templates/email_change.html` — Changement d'adresse e-mail (`type=email_change`)
- `supabase/templates/magic_link.html` — Lien de connexion (`type=magiclink`)
- `supabase/templates/invite.html` — Invitation collaborateur/partenaire (`type=invite`)

## Prérequis Supabase Free Tier : activer un Custom SMTP gratuit

Sur le plan **Free** de Supabase, la modification des templates d'e-mail est bloquée tant que le mailer par défaut (`noreply@mail.app.supabase.io`) est actif (`entitlement_required: auth.email_templates`).

Activer un **Custom SMTP gratuit** débloque immédiatement **les 5 templates AfroLink**, supprime la mention *Supabase Auth*, et lève la limite de 2 e-mails/heure (sans passer au plan Pro) :

- **Production recommandée** : **Resend** (`smtp.resend.com`, port `465`, user `resend`, pass = votre clé API `re_...`, 3 000 e-mails/mois gratuits) ou **Brevo** (`smtp-relay.brevo.com`, port `587`, 300 e-mails/jour gratuits).
- **Développement rapide (Gmail)** : activez la validation en 2 étapes sur votre compte Gmail, créez un **Mot de passe d'application** (16 caractères), puis utilisez `smtp.gmail.com`, port `465`, user = votre adresse Gmail, pass = le mot de passe d'application.

### Option 1 — Configurer SMTP + déployer les 5 templates en 1 commande

```powershell
$env:SUPABASE_ACCESS_TOKEN="sbp_..."
$env:SMTP_HOST="smtp.resend.com"       # ou smtp.gmail.com / smtp-relay.brevo.com
$env:SMTP_PORT="465"                   # 465 ou 587
$env:SMTP_USER="resend"                # ou votre e-mail Gmail / login Brevo
$env:SMTP_PASS="votre_cle_ou_app_pass"
$env:SMTP_SENDER_EMAIL="no-reply@votre-domaine.com"
$env:SMTP_SENDER_NAME="AfroLink"
pnpm auth:push-emails
```

### Option 2 — Activer SMTP dans le Dashboard puis pousser les templates

1. Activez **Enable Custom SMTP** sur <https://supabase.com/dashboard/project/ydrdrbovovvhigbbxwqt/auth/smtp>.
2. Lancez ensuite :

```powershell
$env:SUPABASE_ACCESS_TOKEN="sbp_..."
pnpm auth:push-emails
```

### Mettre à jour uniquement les URLs (`http://localhost:3100/**`) dès maintenant

Fonctionne même avant la configuration SMTP :

```powershell
$env:SUPABASE_ACCESS_TOKEN="sbp_..."
pnpm auth:push-emails -- --urls-only
```
