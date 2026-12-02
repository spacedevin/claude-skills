#!/usr/bin/env bash
# Download the Tish language guide for LLMs and print the local path.
# Cached for 24h in ${TISH_GUIDE_DIR:-~/.cache/tish-skill}. Pass --force to refresh.
# Order: tishlang.com/llms-full.txt -> tishlang.com/llms.txt -> docs/LANGUAGE.md on GitHub.
set -euo pipefail
dir="${TISH_GUIDE_DIR:-$HOME/.cache/tish-skill}"
out="$dir/tish-guide.md"
mkdir -p "$dir"

if [ "${1:-}" != "--force" ] && [ -s "$out" ] && [ -n "$(find "$out" -mmin -1440 2>/dev/null)" ]; then
  echo "$out"; exit 0
fi

sources=(
  "https://tishlang.com/llms-full.txt"
  "https://tishlang.com/llms.txt"
  "https://raw.githubusercontent.com/tishlang/tish/main/docs/LANGUAGE.md"
)
tmp="$out.tmp"
for url in "${sources[@]}"; do
  # Only accept a 200 with non-HTML content (a 404 page is HTML).
  if code=$(curl -fsSL --max-time 20 -o "$tmp" -w '%{http_code} %{content_type}' "$url" 2>/dev/null) \
     && [[ "$code" == 200* ]] && [[ "$code" != *html* ]] && [ -s "$tmp" ]; then
    { echo "<!-- source: $url, fetched $(date -u +%Y-%m-%dT%H:%MZ) -->"; cat "$tmp"; } > "$out"
    rm -f "$tmp"
    echo "$out"; exit 0
  fi
done
rm -f "$tmp"
if [ -s "$out" ]; then
  echo "warning: could not refresh the guide; using the cached copy" >&2
  echo "$out"; exit 0
fi
echo "error: could not download the Tish guide (offline?). Read https://tishlang.com/docs instead." >&2
exit 1
