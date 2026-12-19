#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ ! -f frontend/dist/index.html ]]; then
  echo "Run npm ci && npm run build inside frontend first." >&2
  exit 1
fi
PRIVATE_DIR="order-tracker-private"
if [[ ! -f api/config/config.example.php ]]; then
  echo "Missing api/config/config.example.php." >&2
  exit 1
fi
if [[ -n "$(find frontend/dist -iname config.local.php -print -quit)" ]]; then
  echo "Remove private configuration from frontend/dist before packaging." >&2
  exit 1
fi
# Check both entry bundles before removing anything from the previous package.
bundles=()
for ext in js css; do
  bundle=$(grep -Eo "assets/index-[A-Za-z0-9_-]{8}\.$ext" frontend/dist/index.html || true)
  if [[ -z "$bundle" || ! -s "frontend/dist/$bundle" ]]; then
    echo "Missing or invalid $ext bundle. Rebuild the frontend before packaging." >&2
    exit 1
  fi
  bundles+=("$bundle")
done
for dir in deploy deploy/public deploy/public/assets; do
  if [[ -L "$dir" ]]; then
    echo "Refusing to clean assets through a symbolic link: $dir" >&2
    exit 1
  fi
done
mkdir -p deploy/public/api "deploy/$PRIVATE_DIR/api"
# Only prune this project's hashed Vite entry files absent from the new build.
for file in deploy/public/assets/index-*.{js,css}; do
  name=${file##*/}
  if [[ "$name" =~ ^index-[A-Za-z0-9_-]{8}\.(js|css)$ &&
        -f "$file" && ! -L "$file" && ! -e "frontend/dist/assets/$name" ]]; then
    rm -- "$file"
  fi
done
cp -R frontend/dist/. deploy/public/
for bundle in "${bundles[@]}"; do
  cmp "frontend/dist/$bundle" "deploy/public/$bundle"
done
# Only the public entry point is in the web root. Never copy local credentials.
mkdir -p "deploy/$PRIVATE_DIR/api/config"
cp api/config/{config.example.php,database.php} "deploy/$PRIVATE_DIR/api/config/"
for dir in controllers middleware models public bin; do
  mkdir -p "deploy/$PRIVATE_DIR/api/$dir"
  find "api/$dir" -maxdepth 1 -type f -name '*.php' ! -name config.local.php -exec cp {} "deploy/$PRIVATE_DIR/api/$dir/" \;
done
if [[ ! -f "api/public/index.php" || ! -f "deploy/$PRIVATE_DIR/api/public/index.php" ]]; then
  echo "Missing private API entry point." >&2
  exit 1
fi
cat > deploy/public/api/index.php <<PHP
<?php
require __DIR__.'/../../${PRIVATE_DIR}/api/public/index.php';
PHP
echo "Deployment ready. Keep config.local.php private and exclude it from routine uploads."
