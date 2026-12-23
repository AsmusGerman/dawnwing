#!/usr/bin/env bash
# Run from the repository root after bun install. No comparator packages enter the library.
set -euo pipefail
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
bun build src/index.ts --target=browser --outfile="$work/dawnwing.mjs" >&2
cp bench/compare-signals.mjs "$work/"
cd "$work"
echo '{"private":true,"type":"module"}' > package.json
npm install --no-audit --no-fund --ignore-scripts --save-exact solid-js@2.0.6 @preact/signals-core@1.15.0 >&2
# Without --production, Solid would be its much slower development build.
bun build compare-signals.mjs --target=browser --production --outfile=run.mjs >&2
node --conditions=browser run.mjs
