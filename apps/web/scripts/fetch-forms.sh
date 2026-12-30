#!/usr/bin/env bash
# Copies the pictures that are not kept in this public repo (the 小學堂 traces,
# public/forms/sinica-*.svg, and the Font Awesome Pro icons,
# public/icons/fa-pro-*.svg) from the private repo
# hanzi-old-forms, cloned beside verbarium (or wherever FORMS_REPO_DIR points).
set -euo pipefail

here="$(cd "$(dirname "$0")/.." && pwd)"
source_dir="${FORMS_REPO_DIR:-$here/../../../hanzi-old-forms}"

if [ ! -d "$source_dir" ]; then
  echo "No hanzi-old-forms at $source_dir. Clone it beside verbarium: gh repo clone ebbmango/hanzi-old-forms" >&2
  exit 1
fi

mkdir -p "$here/public/forms"
rm -f "$here/public/forms"/sinica-*.svg
cp "$source_dir"/sinica-*.svg "$here/public/forms/"
echo "Copied $(ls "$source_dir"/sinica-*.svg | wc -l | tr -d ' ') pictures from $source_dir into public/forms."

mkdir -p "$here/public/icons"
rm -f "$here/public/icons"/fa-pro-*.svg
cp "$source_dir"/icons/fa-pro-*.svg "$here/public/icons/"
echo "Copied $(ls "$source_dir"/icons/fa-pro-*.svg | wc -l | tr -d ' ') icons from $source_dir/icons into public/icons."
