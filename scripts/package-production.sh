#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ ! -f frontend/dist/index.html ]]; then
  echo "Run npm ci && npm run build inside frontend first." >&2
  exit 1
fi
mkdir -p deploy/public/api deploy/private/api
cp -R frontend/dist/. deploy/public/
# Only the public entry point is in the web root. Never copy local credentials.
for dir in config controllers middleware models public bin; do
  mkdir -p "deploy/private/api/$dir"
  find "api/$dir" -maxdepth 1 -type f -name '*.php' ! -name config.local.php -exec cp {} "deploy/private/api/$dir/" \;
done
cat > deploy/public/api/index.php <<'PHP'
<?php
require __DIR__.'/../../private/api/public/index.php';
PHP
echo "Deployment ready. Set document root to deploy/public and configure deploy/private/api/config/config.local.php."
