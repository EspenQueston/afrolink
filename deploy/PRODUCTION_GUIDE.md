# AfroLink — Guide de Mise en Production (VPS + Domaine + Email + APK Direct)

Ce guide permet de déployer **Web / PWA**, **Admin Panel** et l’**Application Mobile en téléchargement direct (sans Play Store ni App Store)** sur votre propre VPS Ubuntu.

---

## 1. Configuration DNS (chez votre registrar)

Pointez votre domaine vers l’IP publique de votre VPS (`IP_VPS`) :

| Type | Nom | Valeur | Rôle |
|---|---|---|---|
| `A` | `@` | `IP_VPS` | Site Web / PWA (`https://YOUR_DOMAIN`) |
| `A` | `www` | `IP_VPS` | Redirection / alias Web |
| `A` | `admin` | `IP_VPS` | Admin Panel isolé (`https://admin.YOUR_DOMAIN`) |

### Configuration Email (Resend — recommandé)
1. Créez un compte gratuit sur [resend.com](https://resend.com) → **Domains** → **Add Domain** (`YOUR_DOMAIN`).
2. Ajoutez les enregistrements DNS `SPF (TXT)`, `DKIM (TXT)` et `DMARC` fournis par Resend.
3. Une fois le domaine vérifié, créez une clé API `re_...` et utilisez votre adresse d’envoi (`AfroLink <no-reply@YOUR_DOMAIN>`).

---

## 2. Préparation du VPS (Ubuntu 22.04 / 24.04)

Connectez-vous en SSH sur votre VPS :

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl nginx certbot python3-certbot-nginx ufw

# Firewall (SSH + HTTP/HTTPS uniquement)
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw --force enable

# Node.js 22 LTS + pnpm + PM2
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pnpm pm2
```

---

## 3. Cloner & Configurer AfroLink

```bash
sudo mkdir -p /var/www/afrolink /var/log/afrolink
sudo chown -R $USER:$USER /var/www/afrolink /var/log/afrolink
git clone https://github.com/EspenQueston/afrolink.git /var/www/afrolink
cd /var/www/afrolink

# Créer le fichier d'environnement production
cp deploy/.env.production.example .env.production
chmod 600 .env.production
```

Générez 4 secrets cryptographiques uniques et collez-les dans `.env.production` :
```bash
openssl rand -hex 32   # SESSION_SECRET
openssl rand -hex 32   # ORG_REGISTRATION_ENCRYPTION_KEY
openssl rand -hex 32   # MESSAGE_ENCRYPTION_KEY
openssl rand -hex 32   # WEBHOOK_SIGNING_SECRET
```

Éditez `.env.production` (`nano .env.production`) et remplacez `YOUR_DOMAIN`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `AFROLINK_ADMIN_EMAIL` et vos accès DB/Supabase.

---

## 4. Activer Nginx + HTTPS Automatique (Let's Encrypt)

```bash
sudo cp /var/www/afrolink/deploy/nginx-afrolink.conf /etc/nginx/sites-available/afrolink
sudo sed -i 's/YOUR_DOMAIN/ton-domaine.com/g' /etc/nginx/sites-available/afrolink
sudo ln -sf /etc/nginx/sites-available/afrolink /etc/nginx/sites-enabled/afrolink
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

# Certificat SSL gratuit + renouvellement auto
sudo certbot --nginx -d ton-domaine.com -d www.ton-domaine.com -d admin.ton-domaine.com
```

---

## 5. Lancer le Déploiement Web + Admin

```bash
bash /var/www/afrolink/deploy/deploy-vps.sh
pm2 startup   # Exécutez la commande affichée pour redémarrage auto après reboot
```

Vérifiez :
- Web / PWA : `https://ton-domaine.com/fr`
- Santé API : `https://ton-domaine.com/api/v1/health`
- Admin Panel : `https://admin.ton-domaine.com`

---

## 6. Application Mobile en Téléchargement Direct (Sans Play Store / Sans App Store)

### A. Android — Fichier `.apk` signé hébergé sur votre domaine
1. Remplacez `https://afrolink.app/api/v1` par `https://ton-domaine.com/api/v1` dans `apps/mobile/eas.json` (profil `beta-apk`).
2. Lancez le build APK production depuis votre PC :
   ```bash
   cd apps/mobile
   npx eas-cli build --platform android --profile beta-apk
   ```
3. Téléchargez le fichier `.apk` généré par EAS, renommez-le `afrolink-latest.apk` et envoyez-le sur votre VPS :
   ```bash
   scp afrolink-latest.apk user@IP_VPS:/var/www/afrolink/apps/web/public/downloads/afrolink-latest.apk
   ```
4. Vos testeurs Android ouvrent **`https://ton-domaine.com/fr/download`** (ou scannent le QR code sur le site) → clic sur **Télécharger APK** → installation directe en 10 secondes (autoriser *Sources inconnues* sur le téléphone).

### B. iPhone / iOS — Installation directe sans App Store (PWA Native-Like)
Apple bloque l’installation directe de fichiers `.ipa` sans App Store / TestFlight. En phase test, vos utilisateurs iPhone disposent déjà de la **PWA AfroLink** (même design, icône sur l’écran d’accueil, mode plein écran) :
1. Ouvrir `https://ton-domaine.com/fr` dans **Safari**.
2. Toucher **Partager (`↑`)** → **Sur l’écran d’accueil**.
3. L’application AfroLink s’installe instantanément sans passer par l’App Store.
