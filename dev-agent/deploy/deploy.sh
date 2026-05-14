#!/usr/bin/env bash
# Load the packaged agent into a running mimOE instance
set -e

AGENT_NAME=$(node -p "require('./package.json').name")
VERSION=$(node -p "require('./package.json').version")
TAR_NAME="${AGENT_NAME}-v${VERSION}.tar"
MIMOE_BASE="${MIMOE_BASE_URL:-http://localhost:8083}"
ACCESS_TOKEN="${MIMOE_ACCESS_TOKEN:-1234}"

PACKAGE_PATH="./build/${TAR_NAME}"

if [ ! -f "${PACKAGE_PATH}" ]; then
  echo "[mim-build] Package not found. Run npm run build && npm run package first."
  exit 1
fi

echo "[mim-build] Loading ${TAR_NAME} into mimOE at ${MIMOE_BASE}..."
HTTP_STATUS=$(curl -s -o /tmp/mim_deploy_response.json -w "%{http_code}" \
  -X POST "${MIMOE_BASE}/mim/v1/mgmt/images/load" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H "Content-Type: application/octet-stream" \
  --data-binary "@${PACKAGE_PATH}")

echo "[mim-build] HTTP status: ${HTTP_STATUS}"
echo "[mim-build] Response:"
cat /tmp/mim_deploy_response.json
echo ""

if [ "${HTTP_STATUS}" -ge 200 ] && [ "${HTTP_STATUS}" -lt 300 ]; then
  echo "[mim-build] Deployment complete. Check mimOE Studio to start the container."
else
  echo "[mim-build] Deployment failed (HTTP ${HTTP_STATUS}). See response above."
  exit 1
fi
