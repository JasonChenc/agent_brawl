#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export SMOKE_PASSWORD="$(openssl rand -hex 24)"
export DATABASE_URL="postgresql://postgres:$SMOKE_PASSWORD@db:5432/postgres"
export ADMIN_ENABLED=1 NOTICES_ENABLED=1
export IMAGE_MASTER_KEY="" TOKEN_LINK_API_KEY="" PROVIDERS_ENABLED=0
project="brawl-check-$(openssl rand -hex 8)"
compose() {
  docker compose --env-file /dev/null -p "$project" -f deploy/compose.yaml -f deploy/smoke.yaml "$@"
}
trap 'compose down --volumes --remove-orphans' EXIT
compose build
compose up -d --wait db
compose run --rm --no-deps api ./node_modules/.bin/prisma db push --skip-generate
compose up -d --wait --wait-timeout 120
compose exec -T api node --input-type=module -e '
  import sharp from "sharp";
  import assert from "node:assert/strict";
  assert.equal(process.platform,"linux");
  assert.equal(process.env.NODE_ENV,"production");
  const data=await sharp({create:{width:2,height:2,channels:3,background:"#123456"}}).webp().toBuffer();
  assert.equal((await sharp(data).metadata()).format,"webp");
'
compose exec -T worker node -e 'require("node:assert/strict").equal(process.env.NOTICES_ENABLED,"1")'
before_api=$(compose ps -q api)
before_worker=$(compose ps -q worker)
before_game=$(compose ps -q game)
before_admin=$(compose ps -q admin)
compose up -d --no-deps --force-recreate --wait --wait-timeout 90 admin
test "$(compose ps -q api)" = "$before_api"
test "$(compose ps -q worker)" = "$before_worker"
test "$(compose ps -q game)" = "$before_game"
test "$(compose ps -q admin)" != "$before_admin"
origin="http://$(compose port game 80)"
test "$(curl -fsS -L -o /dev/null -w '%{url_effective}' "$origin/admin")" = "$origin/admin/"
for resource in skill.md art.md openapi.json health/live; do
  curl -fsS "$origin/$resource" -o /dev/null
done
for path in / /admin/; do
  html=$(curl -fsS "$origin$path")
  entry=$(printf '%s' "$html" | grep -oE 'src="/(admin/)?assets/[^"]+\.js"' | cut -d '"' -f2)
  test -n "$entry"
  curl -fsS "$origin$entry" -o /dev/null
  sheet=$(printf '%s' "$html" | grep -oE 'href="/(admin/)?assets/[^"]+\.css"' | cut -d '"' -f2)
  test -n "$sheet"
  curl -fsS "$origin$sheet" -o /dev/null
done
curl -fsS "$origin/health/ready" | grep -F '"ok":true'
curl -fsS "$origin/api/v1/notices" | grep -F '"signed":false'
for attempt in {1..20}; do
  if compose exec -T db psql -U postgres -Atc "SELECT count(*) FROM \"RecordKV\" WHERE id='atlas-worker:production'" | grep -qx 1; then
    echo "Split container checks passed"
    exit 0
  fi
  sleep 2
done
echo "Missing worker heartbeat" >&2
exit 1
