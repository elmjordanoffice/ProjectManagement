#!/bin/sh
# Puts a backup made by backup.sh back, on the same machine or a new one with the same .env. Everything the
# copy holds now is replaced by what the backup holds.
#
#   ./restore.sh backups/2027-03-10-020000
set -eu
cd "$(dirname "$0")"
[ $# -ge 1 ] && [ -f "$1/database.dump" ] && [ -f "$1/files.tar" ] || { echo "Say which backup: ./restore.sh backups/2027-03-10-020000" >&2; exit 2; }
from=$1
(cd "$from" && sha256sum --check --quiet SHA256SUMS) || { echo "The backup is damaged. Nothing was changed." >&2; exit 1; }
if [ "${2:-}" != --yes ]; then
  printf 'Everything this copy holds now is replaced by the backup %s. Type yes to go on: ' "$from"
  read -r answer
  [ "$answer" = yes ] || { echo "Nothing was changed."; exit 1; }
fi

docker compose up --detach --wait db
docker compose stop app
# The two database users belong to the server and not to the backup, whose rights name them. The app gives them their passwords when it starts.
docker compose exec -T db psql --username almodeer_owner --dbname postgres --quiet --set ON_ERROR_STOP=1 <<'END'
drop database if exists almodeer with (force);
create database almodeer owner almodeer_owner;
do $$ begin
  if to_regrole('almodeer_app') is null then create role almodeer_app login; end if;
  if to_regrole('almodeer_auth') is null then create role almodeer_auth login; end if;
end $$;
END
docker compose exec -T db pg_restore --username almodeer_owner --dbname almodeer --exit-on-error --single-transaction < "$from/database.dump"
docker compose run --rm --no-deps -T --entrypoint sh app -c 'mkdir -p /var/data/files && find /var/data/files -mindepth 1 -delete && tar --extract --file - --directory /var/data/files' < "$from/files.tar"
docker compose up --detach --wait
echo "Restored from $from."
