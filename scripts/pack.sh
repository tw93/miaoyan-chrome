#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

node scripts/test-pipeline.mjs

VERSION="$(node -e "console.log(JSON.parse(require('fs').readFileSync('manifest.json','utf8')).version)")"
mkdir -p dist
OUT="dist/miaoyan-markdown-viewer-v${VERSION}.zip"
rm -f "$OUT"

zip -r -q "$OUT" \
  manifest.json \
  LICENSE \
  _locales \
  icons \
  src \
  vendor \
  -x "*.DS_Store" "*__MACOSX*"

SIZE="$(du -h "$OUT" | awk '{print $1}')"
echo "Packed $OUT ($SIZE)"
