#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

if ! command -v zip >/dev/null 2>&1; then
  echo "error: zip is required but not installed" >&2
  exit 1
fi

version="$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' manifest.json | head -n 1)"
if [[ -z "${version}" ]]; then
  echo "error: unable to read version from manifest.json" >&2
  exit 1
fi

mkdir -p dist
artifact="dist/auto-pip-on-unfocus-${version}.xpi"

rm -f "$artifact" "${artifact}.sha256"
zip -X -q -9 "$artifact" \
  manifest.json \
  background.js \
  content.js \
  helper.html \
  helper-title.js \
  helper.js \
  README.md

shasum -a 256 "$artifact" | tee "${artifact}.sha256"
echo "Built: $artifact"
