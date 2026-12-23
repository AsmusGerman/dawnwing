#!/usr/bin/env bash
# Makes a project of each kind with the packed `create-dawnwing`, as `npm create` would, then installs,
# checks and builds it. The library comes from this folder, so nothing has to be published.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

cd "$root"
library_version="$(node -p 'require("./package.json").version')"
create_version="$(node -p 'require("./create/package.json").version')"
if [ "$library_version" != "$create_version" ]; then
  echo "dawnwing is $library_version, but create-dawnwing is $create_version. A new project would get the wrong one." >&2
  exit 1
fi

bun run build
bunx publint --strict create
bun pm pack --filename "$work/dawnwing.tgz" > /dev/null
(cd create && bun pm pack --ignore-scripts --filename "$work/create-dawnwing.tgz" > /dev/null)

# `npm publish` runs this too, and hands its own options, such as --dry-run, to every npm inside.
for option in "${!npm_config_@}"; do unset "$option"; done

# With npm and not Bun, because that is what most people have.
cd "$work"
npm install --no-save --no-audit --no-fund --loglevel=error --prefix tool ./create-dawnwing.tgz
for kind in app widget; do
  node "tool/node_modules/.bin/create-dawnwing" "my $kind" "--$kind" --library "file:../dawnwing.tgz"
  (cd "my $kind" && npm install --no-audit --no-fund --loglevel=error && npm run check && npm run build)
done
test -f "my app/dist/index.html"
# One file, or people would have to load the styles as well.
test "$(ls "my widget/dist")" = "widget.js"
echo "New projects of both kinds work."
