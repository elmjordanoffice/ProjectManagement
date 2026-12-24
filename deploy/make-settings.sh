#!/bin/sh
# Writes the settings of a copy on one machine to .env beside this file: the address, who may open the first
# account, and every secret, made here and now. It never overwrites, because a new file key would make every
# uploaded file unreadable.
#
#   ./make-settings.sh pm.example.com you@example.com
set -eu
cd "$(dirname "$0")"

[ $# -eq 2 ] || { echo "Say the address people will open and your own email: ./make-settings.sh pm.example.com you@example.com" >&2; exit 2; }
host=$1 email=$2
case $host in *[!A-Za-z0-9.-]*|'') echo "The address is the name alone, such as pm.example.com, with no https:// and no slash." >&2; exit 2;; esac
case $email in ?*@?*.?*) ;; *) echo "$email is not an email address." >&2; exit 2;; esac
command -v openssl >/dev/null || { echo "openssl makes the secrets, and is not installed here." >&2; exit 1; }
[ ! -e .env ] || { echo ".env is there already and was left as it is. It holds the key to the uploaded files: never throw it away." >&2; exit 1; }

secret() { openssl rand -hex 32; }
umask 077
new=$(mktemp ./.env.XXXXXX)
trap 'rm -f "$new"' EXIT
cat > "$new" <<END
# Made by make-settings.sh. Keep a copy of this file somewhere safe, apart from the backups: without
# FILE_ENCRYPTION_KEY nobody can read the uploaded files again. docs/settings.md explains every line.

ALMODEER_HOST=$host
BETTER_AUTH_URL=https://$host
# Who may open an account without an invitation: addresses, or whole domains such as @example.com, with commas between.
ALMODEER_SIGN_UP_EMAILS=$email

# Sign-in: fill in one provider at least (docs/deploy.md, "Sign-in"). Keep the single quotes.
GOOGLE_CLIENT_ID=''
GOOGLE_CLIENT_SECRET=''
MICROSOFT_CLIENT_ID=''
MICROSOFT_CLIENT_SECRET=''
MICROSOFT_TENANT_ID=''
OIDC_ISSUER=''
OIDC_CLIENT_ID=''
OIDC_CLIENT_SECRET=''
OIDC_NAME=''

# Deputy: everything else works without it.
ANTHROPIC_API_KEY=''
AI_MODEL=''

# Secrets. Leave them as they are.
DATABASE_PASSWORD=$(secret)
ALMODEER_APP_DB_PASSWORD=$(secret)
ALMODEER_AUTH_DB_PASSWORD=$(secret)
BETTER_AUTH_SECRET=$(secret)
FILE_SIGNING_SECRET=$(secret)
FILE_ENCRYPTION_KEY=$(openssl rand -base64 32)
END
mv "$new" .env
trap - EXIT
echo "The settings are in $(pwd)/.env. Now fill in a sign-in provider there, and keep a copy of the file somewhere safe."
