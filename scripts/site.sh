#!/usr/bin/env bash
# The site with the live examples.
#   bun run site          starts it, to work on it
#   bun run site:build    makes site/dist. For another address: BASE=/dawnwing/ bun run site:build
set -euo pipefail
cd "$(dirname "$0")/.."

export BASE="${BASE:-/}"
bun run build

# The examples are apps of their own. They go into the site as finished pages.
rm -rf site/public/live
for example in examples/*/; do
  name="$(basename "$example")"
  (cd "$example" && bunx vite build --base "${BASE}live/$name/" --outDir "../../site/public/live/$name" --emptyOutDir --logLevel warn)
done

cd site
if [ "${1:-}" = "dev" ]; then
  exec bunx vite
fi
bunx vite build --logLevel warn

# A simple web server only finds files, so each page gets one.
for example in ../examples/*/; do
  mkdir -p "dist/$(basename "$example")"
  cp dist/index.html "dist/$(basename "$example")/index.html"
done
node build/not-found.ts
echo "The site is in site/dist."
