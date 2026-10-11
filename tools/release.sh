#!/bin/sh
# Publish a GitHub release for the version in VERSION, with the app attached under its full name.
# Usage: tools/release.sh "short summary" "- bullet one
# - bullet two"
set -e
cd "$(dirname "$0")/.."
V=$(cat VERSION)
python3 build.py >/dev/null
TMP=$(mktemp -d)
cp index.html "$TMP/Phosphor-FX-Lab-v$V.html"
gh release create "v$V" "$TMP/Phosphor-FX-Lab-v$V.html" -R Kyanite11/phosphor --title "v$V · $1" --notes "$2

Saved $(date +%Y-%m-%d). Download Phosphor-FX-Lab-v$V.html below and open it in Chrome: that one file is the whole app."
rm -rf "$TMP"
