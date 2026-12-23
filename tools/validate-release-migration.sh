#!/usr/bin/env bash
set -euo pipefail

serving=guild-migration-baseline
if [[ "${BRIDGE_ONLY:-false}" == true ]]; then
  if [[ -n "$DEPLOY_IMAGE" || "$ALLOW_ROLLBACK_INCOMPATIBLE" == true ]]; then
    echo '::error title=Conflicting release modes::Select bridge_only alone, without image or allow_rollback_incompatible.'
    exit 1
  fi
  serving=guild-migration-bridge
  docker build -f tools/migration-bridge.Dockerfile -t "$serving" .
  docker run --rm -i --network none "$serving" node --input-type=module <tests/bridge-startup.mjs
fi

work=$(mktemp -d)
network="guild-migration-$RANDOM-$RANDOM"
mysql="$network-mysql"
old="$network-current"
restart="$network-restart"
next="$network-next"
stage='Create isolated MySQL'
cleanup() {
  local status=$?
  if (( status != 0 )); then
    echo "::error title=$stage failed::Isolated validation stopped at this stage. Production schema was not accessed."
  fi
  docker rm -f "$old" "$restart" "$next" "$mysql" >/dev/null 2>&1 || true
  docker network rm "$network" >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT

openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj '/CN=Migration CI CA' \
  -keyout "$work/ca-key.pem" -out "$work/ca.pem" >"$work/openssl.log" 2>&1
openssl req -newkey rsa:2048 -nodes -subj '/CN=mysql' -keyout "$work/server-key.pem" \
  -out "$work/server.csr" >>"$work/openssl.log" 2>&1
printf 'subjectAltName=DNS:mysql,DNS:localhost\n' >"$work/server.ext"
openssl x509 -req -CA "$work/ca.pem" -CAkey "$work/ca-key.pem" -CAcreateserial \
  -in "$work/server.csr" -out "$work/server.pem" -days 1 -extfile "$work/server.ext" >>"$work/openssl.log" 2>&1
# This short-lived test key is read by the MySQL container's non-root user.
chmod 755 "$work"
chmod 644 "$work/server-key.pem"

docker network create "$network" >/dev/null
docker run -d --name "$mysql" --network "$network" --network-alias mysql -p 127.0.0.1::3306 \
  -e MYSQL_ROOT_PASSWORD=synthetic-ci-root-password -e MYSQL_DATABASE=migration_validation \
  -e MYSQL_USER=migration_ci -e MYSQL_PASSWORD=synthetic-ci-mysql-password \
  -v "$work:/validation:ro" mysql:8.4 \
  --ssl-ca=/validation/ca.pem --ssl-cert=/validation/server.pem --ssl-key=/validation/server-key.pem >/dev/null
for attempt in $(seq 1 60); do
  if docker exec "$mysql" mysqladmin ping --protocol=TCP -h 127.0.0.1 --silent >/dev/null 2>&1; then break; fi
  if [[ "$attempt" == 60 ]]; then
    echo 'The disposable MySQL container did not accept connections within 60 seconds.'
    exit 1
  fi
  sleep 1
done

cat >"$work/database.env" <<'ENV'
NODE_ENV=production
APP_ORIGIN=https://guild.example.test
DB_HOST=mysql
DB_PORT=3306
DB_DATABASE=migration_validation
DB_USERNAME=migration_ci
DB_PASSWORD=synthetic-ci-mysql-password
DB_SSL_MODE=verify_identity
DB_SSL_CA_FILE=/validation/ca.pem
R2_ENDPOINT=https://00000000000000000000000000000000.r2.cloudflarestorage.com
R2_BUCKET=migration-validation
R2_ACCESS_KEY_ID=synthetic-r2-key
R2_SECRET_ACCESS_KEY=synthetic-r2-secret
ENV
db_port=$(docker port "$mysql" 3306/tcp | cut -d: -f2)
db() {
  # Match the TLS hostname and connect to Docker's IPv4 loopback port.
  env -i PATH="$PATH" DB_HOST=localhost DB_PORT="$db_port" DB_SSL_CA_FILE="$work/ca.pem" \
    node --dns-result-order=ipv4first --env-file="$work/database.env" tools/release-migration.js "$@"
}
container() {
  docker run --network "$network" --env-file "$work/database.env" \
    -v "$work/ca.pem:/validation/ca.pem:ro" "$@"
}
start_api() {
  container -d --name "$1" -p 127.0.0.1::3001 "$2" >/dev/null
}
smoke() {
  local port
  port=$(docker port "$2" 3001/tcp | cut -d: -f2) || port=
  node tools/smoke-migration-release.js "$1" "$port" "$2" "$3"
}

stage='Initialize deployed image schema'
container --rm guild-migration-baseline node --input-type=module -e '
import { createMysqlDatabase } from "./server/database/mysql.js";
import { migrateMysql } from "./server/database/migrate.js";
import { mysqlMigrations } from "./server/database/migrations.js";
const db = createMysqlDatabase(process.env);
try { await migrateMysql(db, mysqlMigrations); } finally { await db.close(); }'
printf '%s' '{"username":"migration-admin","password":"synthetic-migration-password"}' |
  container --rm -i guild-migration-baseline node server/create-account.js
stage='Read isolated baseline ledger from runner'
baseline=$(db fingerprint)
stage='Verify serving image before migration'
start_api "$old" "$serving"
smoke ready "$old" -
smoke write "$old" 98765001

stage='Apply candidate migration to isolated MySQL'
if [[ -z "$DEPLOY_IMAGE" ]]; then
  db apply-validation
  target=$(db fingerprint)
else
  target=$baseline
fi
stage='Validate old image serving after migration'
smoke write "$old" 98765002

if [[ -z "$DEPLOY_IMAGE" ]]; then
  stage='Validate candidate API and its reads of old writes'
  start_api "$next" guild-migration-candidate
  smoke ready "$next" -
  smoke read "$next" 98765001
  smoke read "$next" 98765002

  stage='Validate old image restart after migration'
  start_api "$restart" "$serving"
  if smoke ready "$restart" -; then
    smoke read "$restart" 98765002
    smoke write "$restart" 98765003
    smoke read "$next" 98765003
  else
    status=$?
    if [[ "$status" != 42 || "$ALLOW_ROLLBACK_INCOMPATIBLE" != true || "$target" == "$baseline" ]]; then
      if [[ "$status" == 42 ]]; then
        echo '::error title=Old image cannot restart (MIGRATION_UNKNOWN_VERSION)::A new migration ID prevents restart. Run bridge_only on this same commit first, or use allow_rollback_incompatible in an approved manual release.'
      fi
      exit "$status"
    fi
    echo '::warning title=Old image cannot restart::Manual release accepted MIGRATION_UNKNOWN_VERSION. Restart and immediate image rollback are unavailable after migration.'
  fi
else
  stage='Validate rollback image against deployed schema'
  start_api "$next" guild-migration-rollback
  smoke ready "$next" -
  smoke read "$next" 98765002
fi
if [[ "${BRIDGE_ONLY:-false}" == true ]]; then
  if [[ "$baseline" == "$target" ]]; then
    echo '::error title=No schema change::A bridge requires a new migration. Use the normal release workflow.'
    exit 1
  fi
  # This run deploys only the bridge. Production must still be on the old schema.
  target=$baseline
fi
printf 'baseline_ledger=%s\ntarget_ledger=%s\n' "$baseline" "$target" >>"$GITHUB_OUTPUT"
echo 'Isolated migration and API validation completed.'
