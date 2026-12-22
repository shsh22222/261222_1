#!/bin/sh
# vendor/three.js を作り直す: npm i three@0.188.0 esbuild のあとに実行
set -e
cd "$(dirname "$0")/.."
npx esbuild tools/three-entry.js --bundle --minify --format=esm --legal-comments=inline --outfile=vendor/three.js
