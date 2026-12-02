#!/usr/bin/env bash
# Fails if anything that looks private is in the repo.
# Add personal strings (names of private workspaces, IDs, handles) one per
# line to .private-denylist (gitignored) to check them locally too.
set -uo pipefail
cd "$(dirname "$0")/.."

files=$(git ls-files --cached --others --exclude-standard | grep -v '^scripts/check-private.sh$')
[ -z "$files" ] && { echo "no files"; exit 0; }

patterns=(
  'nxs_live_[A-Za-z0-9]{6,}'          # Nihmbus API key
  'pop_[A-Za-z0-9]{12,}'              # PopCraft token
  'sk-[A-Za-z0-9]{16,}'               # generic secret key
  'ak_[A-Za-z0-9]{12,}'               # Hypery API key
  'app_[0-9]{8,}_[a-z0-9]+'           # real Hypery client ID
  '\b[0-9a-f]{24}\b'                  # database object IDs
  '(tkt|msn|sub|prj)-[a-z]{2}-[A-Za-z0-9]{4,}'  # Nihmbus internal IDs
  '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.(com|ai|io|dev|app|net|org)\b'  # emails
  'tishstack|zectre|\.internal\b'    # private infrastructure
  '127\.0\.0\.1:[0-9]{4,5}'           # loopback with a fixed private port
  'localhost:310[0-9]'                # private dev ports
  'BEGIN [A-Z ]*PRIVATE KEY'
)

fail=0
for p in "${patterns[@]}"; do
  hits=$(echo "$files" | xargs grep -nEi -- "$p" 2>/dev/null | grep -v 'noreply@' )
  if [ -n "$hits" ]; then echo "== pattern: $p"; echo "$hits"; fail=1; fi
done

if [ -f .private-denylist ]; then
  while IFS= read -r s; do
    [ -z "$s" ] && continue
    case "$s" in \#*) continue;; esac
    hits=$(echo "$files" | xargs grep -nF -- "$s" 2>/dev/null)
    if [ -n "$hits" ]; then echo "== denylist entry (hidden)"; echo "$hits" | cut -d: -f1,2; fail=1; fi
  done < .private-denylist
fi

if [ $fail -eq 0 ]; then echo "privacy check: clean"; else echo "privacy check: FAILED"; fi
exit $fail
