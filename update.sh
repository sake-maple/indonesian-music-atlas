#!/bin/bash
# npm run update [-- 2027-01]
# Imports a month's Discogs data on this computer, then hands it to GitHub, which puts it online.
# Safe to run again: it skips what is already done. Nothing goes online unless every check passes.
set -euo pipefail
if [ -z "${AWAKE:-}" ] && command -v caffeinate >/dev/null; then AWAKE=1 exec caffeinate -i bash "$0" "$@"; fi # no sleeping halfway
cd "$(dirname "$0")"
month="${1:-$(date -u +%Y-%m)}"
[[ "$month" =~ ^20[0-9]{2}-(0[1-9]|1[0-2])$ ]] || { echo "Not a month: $month. Use one such as 2027-01."; exit 1; }
command -v gh >/dev/null || { echo "Install GitHub's tool first: brew install gh, then gh auth login"; exit 1; }
gh repo view --json name >/dev/null || { echo "GitHub's tool can't open this repo. Run gh auth login with the account that owns it."; exit 1; }

have() { sed -n 's/.*"month":"\([0-9-]*\)".*/\1/p' data/source.json 2>/dev/null || true; }
mkdir -p out
latest="$(gh release list --limit 1 --json tagName --jq '.[].tagName')"
latest="${latest#data-}"
if [[ "$latest" > "$(have)" ]]; then
  echo "Getting the $latest data from GitHub, to compare with."
  gh release download "data-$latest" --pattern atlas-data.tar.gz --dir out --clobber
  tar -xzf out/atlas-data.tar.gz
elif [ -z "$(have)" ] && [ -f out/atlas-data.tar.gz ]; then
  tar -xzf out/atlas-data.tar.gz
fi

if [[ "$(have)" < "$month" ]]; then npm run --silent import -- "$month"; fi
month="$(have)" # an older one if the new dump isn't out yet
if [ -z "$month" ] || [[ "$month" == "$latest" ]] || gh release view "data-$month" >/dev/null 2>&1; then echo "Nothing new to put online."; exit 0; fi

npm run --silent db:load
npm run --silent db:report > out/report.md
npm run --silent data:pack
gh release create "data-$month" out/atlas-data.tar.gz --target main --title "Discogs data for $month" --notes-file out/report.md --latest
gh workflow run publish.yml --ref main
echo "Done. GitHub is now loading the $month data into the live site. Check that Publish data turns green in the Actions tab."
