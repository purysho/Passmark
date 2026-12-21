#!/bin/sh
# Creates deploy/.env from deploy/env.example with fresh random secrets (macOS + Linux launchers).
# Never overwrites an existing deploy/.env. POSIX sh + od only.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
deploy=$(dirname -- "$here")
target="$deploy/.env"
example="$deploy/env.example"
[ -f "$target" ] && exit 0
[ -f "$example" ] || { echo "deploy/env.example not found" >&2; exit 1; }
hex() { od -An -N "$1" -tx1 /dev/urandom | tr -d ' \n'; }
tmp="$target.tmp.$$"
while IFS= read -r line || [ -n "$line" ]; do
  case "$line" in
    DB_PASSWORD=*) printf 'DB_PASSWORD=%s\n' "$(hex 24)" ;;
    N8N_ENCRYPTION_KEY=*) printf 'N8N_ENCRYPTION_KEY=%s\n' "$(hex 32)" ;;
    PASSMARK_R13_WEBHOOK_SIGNATURE=*) printf 'PASSMARK_R13_WEBHOOK_SIGNATURE=%s\n' "$(hex 32)" ;;
    *) printf '%s\n' "$line" ;;
  esac
done < "$example" > "$tmp"
mv "$tmp" "$target"
chmod 600 "$target" 2>/dev/null || true
echo "Created deploy/.env with fresh random secrets (keep it private; never commit it)."
