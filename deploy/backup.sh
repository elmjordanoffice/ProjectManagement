#!/bin/sh
# Backs up a copy on one machine, while it runs: the database and the uploaded files, together, in a new
# folder under the one named (backups, beside this file, when none is).
#
#   ./backup.sh [folder]
#
# The files are encrypted, the database is not: keep a backup as carefully as the machine, and on another
# one. The settings (.env) are left out on purpose, so that no backup holds the key to the files.
set -eu
umask 077
cd "$(dirname "$0")"
to=${1:-backups}/$(date -u +%Y-%m-%d-%H%M%S)
mkdir -p "$to"
unfinished=$to
trap '[ -z "$unfinished" ] || { echo "The backup did not finish, and was removed." >&2; rm -rf "$unfinished"; }' EXIT

# The database first: a file that comes in meanwhile is one more than the database knows, never one less.
docker compose exec -T db pg_dump --username almodeer_owner --format custom almodeer > "$to/database.dump"
# tar ends with 1 when a file came or went while it read, which people at work make happen, and with 2 when it failed.
docker compose exec -T app sh -c 'tar --create --file - --directory /var/data/files . || [ $? -eq 1 ]' > "$to/files.tar"
docker compose exec -T db pg_restore --list < "$to/database.dump" > /dev/null
tar --list --file "$to/files.tar" > /dev/null
(cd "$to" && sha256sum database.dump files.tar > SHA256SUMS)

unfinished=
echo "$to"
