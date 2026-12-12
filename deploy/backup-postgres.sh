#!/usr/bin/env bash
set -Eeuo pipefail

umask 077
export RESTIC_CACHE_DIR=/var/cache/mocca-backup/restic
exec 9>/run/mocca-backup.lock
flock -w 7200 9

dump_dir=/var/lib/mocca-backup
dump_file="$dump_dir/mocca_topup.dump"
mkdir -p "$dump_dir" "$RESTIC_CACHE_DIR"
chmod 700 "$dump_dir" "$RESTIC_CACHE_DIR"

if [[ -e "$dump_file" ]]; then
  echo "Stale backup staging file exists; inspect it before retrying" >&2
  exit 1
fi

cleanup() { rm -f -- "$dump_file"; }
trap cleanup EXIT

runuser -u postgres -- pg_dump -Fc --no-owner --no-acl mocca_topup > "$dump_file"
test -s "$dump_file"
pg_restore --list "$dump_file" > /dev/null

restic backup --tag mocca-topup-db "$dump_file"
restic forget --tag mocca-topup-db --group-by tags \
  --keep-daily 14 --keep-weekly 8 --keep-monthly 12 --prune
