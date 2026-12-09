#!/usr/bin/env bash
set -euo pipefail
umask 077
: "${CLOUDFLARE_ACCOUNT_ID:?Cloudflare account ID required}"
: "${CLOUDFLARE_API_TOKEN:?Restricted D1 export token required}"
: "${MALIKS_GROUP_D1_DATABASE_ID:?Production D1 UUID required}"
: "${AWS_ACCESS_KEY_ID:?Read-only R2 access key required}"
: "${AWS_SECRET_ACCESS_KEY:?Read-only R2 secret key required}"
: "${HUB_BACKUP_PUBLIC_KEY:?Recovery OpenPGP public key required}"
: "${HUB_BACKUP_RECIPIENT:?Verified recovery key fingerprint required}"
[[ "$MALIKS_GROUP_D1_DATABASE_ID" =~ ^[[:xdigit:]]{8}-[[:xdigit:]]{4}-[[:xdigit:]]{4}-[[:xdigit:]]{4}-[[:xdigit:]]{12}$ ]] || { echo "Invalid database ID"; exit 1; }
[[ "$HUB_BACKUP_RECIPIENT" =~ ^[[:xdigit:]]{40,64}$ ]] || { echo "Use the full verified recipient fingerprint"; exit 1; }
out="${1:?Specify an encrypted output file outside the repository}"
[[ "$out" == /* && "$out" == *.tar.gz.gpg && ! -e "$out" ]] || { echo "Use a new absolute .tar.gz.gpg output path"; exit 1; }
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"; rm -f "$out.partial"' EXIT
export GNUPGHOME="$tmp/gnupg"
mkdir -m 700 "$GNUPGHOME" "$tmp/data" "$tmp/data/r2"
printf '%s\n' "$HUB_BACKUP_PUBLIC_KEY" | gpg --batch --import >/dev/null 2>&1
gpg --batch --list-keys "$HUB_BACKUP_RECIPIENT" >/dev/null
node --input-type=module - "$tmp/wrangler.json" <<'NODE'
import fs from "node:fs";
fs.writeFileSync(process.argv[2],JSON.stringify({name:"maliks-group-hub-backup",compatibility_date:"2026-05-22",d1_databases:[{binding:"DB",database_name:"maliks-group-hub-db",database_id:process.env.MALIKS_GROUP_D1_DATABASE_ID}]}));
NODE
./node_modules/.bin/wrangler d1 export maliks-group-hub-db --remote --output "$tmp/data/d1.sql" --config "$tmp/wrangler.json"
test -s "$tmp/data/d1.sql"
export AWS_DEFAULT_REGION=auto AWS_EC2_METADATA_DISABLED=true
aws s3 sync s3://maliks-group-hub-files "$tmp/data/r2" --endpoint-url "https://$CLOUDFLARE_ACCOUNT_ID.r2.cloudflarestorage.com" --only-show-errors --no-progress
printf 'Exported at %s UTC. D1 and R2 captured sequentially, not atomically. Requires isolated restore test.\n' "$(date -u +'%Y-%m-%dT%H:%M:%SZ')" > "$tmp/data/README.txt"
(cd "$tmp/data" && find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS)
tar -C "$tmp/data" -czf - . | gpg --batch --yes --trust-model always --recipient "$HUB_BACKUP_RECIPIENT" --encrypt --output "$out.partial"
test -s "$out.partial"
mv "$out.partial" "$out"
echo "Encrypted D1 + R2 export created. Recovery remains unverified."
