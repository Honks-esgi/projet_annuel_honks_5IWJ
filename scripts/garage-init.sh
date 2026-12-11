#!/usr/bin/env bash
# Run once after Garage starts to configure single-node layout, bucket and access key.
# Safe to re-run: all commands use || true so duplicates are ignored.
# Usage: bash scripts/garage-init.sh
set -euo pipefail

# Create the rpc_secret file if it doesn't exist yet (never committed to git)
SECRET_FILE="secrets/garage_rpc_secret"
if [ ! -f "$SECRET_FILE" ]; then
  mkdir -p secrets
  openssl rand -hex 32 > "$SECRET_FILE"
  chmod 600 "$SECRET_FILE"
  echo "Generated $SECRET_FILE"
fi

COMPOSE="docker compose -f docker-compose.yml -f docker-compose.prod.yml"
GRG="$COMPOSE exec garage /garage"

echo "=== Garage node status ==="
NODE_ID=$($GRG node id -q)
echo "Node: $NODE_ID"

echo "=== Assigning layout (single node, zone=dc1, capacity=1G) ==="
# layout apply --version increments; || true is safe on re-run
$GRG layout assign -z dc1 -c 1G "$NODE_ID" || true
LAYOUT_VERSION=$($GRG layout show | grep -oP 'version \K[0-9]+' | tail -1 || echo 1)
$GRG layout apply --version "$((LAYOUT_VERSION + 1))" || true

echo "=== Creating bucket 'honks' ==="
$GRG bucket create honks || true

echo "=== Allowing public read on bucket ==="
$GRG bucket website --allow-website honks || true

echo "=== Creating access key 'honks-api' ==="
KEY_JSON=$($GRG key create honks-api 2>/dev/null || $GRG key info honks-api --show-secret)
ACCESS_KEY=$(echo "$KEY_JSON" | jq -r '.accessKeyId // .access_key_id')
SECRET_KEY=$(echo "$KEY_JSON" | jq -r '.secretAccessKey // .secret_access_key')

echo "=== Granting key access to bucket ==="
$GRG bucket allow honks --read --write --owner --key "$ACCESS_KEY" || true

echo ""
echo "=============================="
echo "Add these to .env on the VPS:"
echo "GARAGE_ENDPOINT=http://garage:3900"
echo "GARAGE_ACCESS_KEY=$ACCESS_KEY"
echo "GARAGE_SECRET_KEY=$SECRET_KEY"
echo "GARAGE_BUCKET=honks"
echo "GARAGE_PUBLIC_URL=https://cdn.dev.honks.fr"
echo "=============================="
