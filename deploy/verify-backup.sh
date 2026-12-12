#!/usr/bin/env bash
set -Eeuo pipefail

umask 077
export RESTIC_CACHE_DIR=/var/cache/mocca-backup/restic
exec 9>/run/mocca-backup.lock
flock -w 7200 9
restore_dir=$(mktemp -d /var/lib/mocca-backup/restore.XXXXXXXX)
restore_db="mocca_restore_$(date +%s)_$$"
db_created=0

cleanup() {
  if [[ "$db_created" == 1 ]]; then
    runuser -u postgres -- dropdb --if-exists "$restore_db"
  fi
  rm -rf -- "$restore_dir"
}
trap cleanup EXIT

restic restore latest --tag mocca-topup-db --verify --target "$restore_dir"
dump_file="$restore_dir/var/lib/mocca-backup/mocca_topup.dump"
test -s "$dump_file"
pg_restore --list "$dump_file" > /dev/null

runuser -u postgres -- createdb --template=template0 "$restore_db"
db_created=1
runuser -u postgres -- pg_restore --exit-on-error --no-owner --no-acl \
  --dbname="$restore_db" < "$dump_file"
table_count=$(runuser -u postgres -- psql -d "$restore_db" -Atc \
  "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'")
if [[ "$table_count" -lt 1 ]]; then
  echo "Restore contained no public tables" >&2
  exit 1
fi
echo "Restore verified: $table_count public tables in temporary database"
