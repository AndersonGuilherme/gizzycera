#!/bin/sh
# Rewrites the version of every stylesheet and script a page names (`styles.css?v=…`, `main.js?v=…`) to the first 10
# hex digits of that file's sha256, so a changed file gets a new URL and the long cache of the old one never shows.
# Run at the image build (Dockerfile) and before a commit that changes a .css or .js: `sh site/stamp-versions.sh site`.
set -eu
cd "${1:-.}"
for page in *.html; do
  for asset in $(grep -oE '[A-Za-z0-9_./-]+\.(css|js)\?v=[0-9a-f]*' "$page" | sed 's/?v=.*//' | sort -u); do
    file="${asset#/}"
    [ -f "$file" ] || { echo "stamp-versions: $page names $asset, which is not here" >&2; exit 1; }
    version=$(sha256sum "$file" | cut -c1-10)
    sed -i "s#$asset?v=[0-9a-f]*#$asset?v=$version#g" "$page"
  done
done
