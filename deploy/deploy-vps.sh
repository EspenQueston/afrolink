#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# AfroLink — Zero-Downtime VPS Deploy / Update Script (Ubuntu 22.04 / 24.04)
# Usage: bash /var/www/afrolink/deploy/deploy-vps.sh
# =============================================================================

APP_DIR="/var/www/afrolink"
ENV_FILE="$APP_DIR/.env.production"

if [ ! -f "$ENV_FILE" ]; then
  echo "[ERROR] Missing $ENV_FILE. Copy deploy/.env.production.example and fill in your secrets first."
  exit 1
fi

mkdir -p /var/log/afrolink
cd "$APP_DIR"

echo "==> 1/5 Pulling latest main branch..."
git fetch origin main
git checkout main
git pull --ff-only origin main

echo "==> 2/5 Loading production environment..."
set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a
cp "$ENV_FILE" "$APP_DIR/apps/web/.env.production.local"
cp "$ENV_FILE" "$APP_DIR/apps/admin/.env.production.local"
chmod 600 "$APP_DIR/apps/web/.env.production.local" "$APP_DIR/apps/admin/.env.production.local"

echo "==> 3/5 Installing workspace dependencies..."
pnpm install --frozen-lockfile

echo "==> 4/5 Building Web/PWA and Admin Panel..."
pnpm --filter @afrolink/web build
pnpm --filter @afrolink/admin build

echo "==> 5/5 Reloading PM2 processes..."
if pm2 describe afrolink-web >/dev/null 2>&1; then
  pm2 reload "$APP_DIR/deploy/ecosystem.config.cjs" --env production
else
  pm2 start "$APP_DIR/deploy/ecosystem.config.cjs" --env production
fi
pm2 save

echo "==> Verifying local health..."
sleep 3
curl -fsS http://127.0.0.1:3100/api/v1/health && echo ""
echo "[OK] AfroLink Web (:3100) & Admin (:3101) deployed successfully!"
