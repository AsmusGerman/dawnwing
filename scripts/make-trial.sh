#!/usr/bin/env bash
# Makes dawnwing-trial.zip: a small project with the library in it, for people who try Dawnwing
# before it is on npm. It installs and builds the project first, as they would. Publishes nothing.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

cd "$root"
bun run build
cp -r trial "$work/dawnwing-trial"
rm -rf "$work/dawnwing-trial/node_modules" "$work/dawnwing-trial/dist"
bun pm pack --filename "$work/dawnwing-trial/dawnwing.tgz" > /dev/null

# With npm and not Bun, because that is what most people have.
cp -r "$work/dawnwing-trial" "$work/check"
cd "$work/check"
npm install --no-audit --no-fund --loglevel=error
npm run build
npm run doctor

rm -f "$root/dawnwing-trial.zip"
cd "$work"
python3 -m zipfile -c "$root/dawnwing-trial.zip" dawnwing-trial
echo "Made dawnwing-trial.zip. Send it to the people who will try Dawnwing."
