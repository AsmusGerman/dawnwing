#!/usr/bin/env bash
# Starts an example: `bun run example shop`. Without a name, it is the shop.
set -euo pipefail
cd "$(dirname "$0")/.."

name="${1:-shop}"
if [ ! -d "examples/$name" ]; then
  echo "There is no example \"$name\". Choose one of: $(ls examples | xargs)"
  exit 1
fi
bun run build
cd "examples/$name"
bun run dev
