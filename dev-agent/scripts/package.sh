#!/usr/bin/env bash
# Package the webpack bundle as a mimOE-loadable .tar
set -e

AGENT_NAME=$(node -p "require('./package.json').name")
VERSION=$(node -p "require('./package.json').version")
TAR_NAME="${AGENT_NAME}-v${VERSION}.tar"

mkdir -p build

echo "[mim-build] Creating package: build/${TAR_NAME}"

if [ ! -f "build/bundle.js" ]; then
  echo "[mim-build] Error: build/bundle.js not found. Run npm run build first."
  exit 1
fi

cat > build/mim.json << EOF
{
  "title": "${AGENT_NAME}",
  "type": "process",
  "container": {
    "name": "${AGENT_NAME}",
    "image": "${AGENT_NAME}:${VERSION}",
    "port": 3000,
    "binds": []
  }
}
EOF

node -e "
const p = require('./package.json');
const runtime = { name: p.name, version: p.version, main: 'bundle.js' };
require('fs').writeFileSync('build/package.json', JSON.stringify(runtime, null, 2));
"

cp .env.example build/.env

tar -cf "build/${TAR_NAME}" -C build bundle.js mim.json package.json .env

echo "[mim-build] Package ready: build/${TAR_NAME}"
