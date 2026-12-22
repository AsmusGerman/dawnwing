#!/usr/bin/env bash
# Installs the packed library in an empty project and builds a small app with it, as a user would.
# This catches what tests on the source cannot: missing files, wrong exports, broken types.
set -euo pipefail

# Everything Dawnwing has, compressed. Raise it only on purpose.
max_bytes=8500

root="$(cd "$(dirname "$0")/.." && pwd)"
project="$(mktemp -d)"
trap 'rm -rf "$project"' EXIT

cd "$root"
bun run build
bunx publint --strict
bun pm pack --filename "$project/dawnwing.tgz" > /dev/null

cd "$project"
cat > package.json <<'JSON'
{ "name": "try-dawnwing", "private": true, "type": "module" }
JSON
cat > tsconfig.json <<'JSON'
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "strict": true,
    "noEmit": true,
    "jsx": "preserve",
    "jsxImportSource": "dawnwing",
    "types": []
  },
  "include": ["main.tsx"]
}
JSON
cat > vite.config.ts <<'TS'
import { defineConfig } from 'vite'
import { dawnwing } from 'dawnwing/vite'

export default defineConfig({ plugins: [dawnwing()] })
TS
cat > main.tsx <<'TSX'
import { component, css, defineElement, each, mount, signal } from 'dawnwing'

const styles = css`
  p { color: teal }
`
const Hello = component<{ name?: string }>(({ name }) => {
  const letters = each(() => [...(name.get() ?? 'you')], (_, index) => index)
  return <div class={styles}><letters.items>{(letter) => <p>{letter.get()}</p>}</letters.items></div>
})
const count = signal(0)

defineElement('hello-dawnwing', Hello, { props: { name: String } })
mount(() => <button onClick={() => count.set(count.get() + 1)}>{count.get()}</button>, document.body)
TSX
echo '<!DOCTYPE html><body><script type="module" src="./main.tsx"></script></body>' > index.html

# The library's types are checked too: skipLibCheck is off.
bun add ./dawnwing.tgz > /dev/null
bun add -d vite@8 typescript@6 > /dev/null
bunx tsc
bunx vite build --logLevel warn

# The size of the whole library, with nothing left out.
echo "export * from 'dawnwing'; export * as runtime from 'dawnwing/runtime'" > everything.ts
bunx esbuild@0.25 everything.ts --bundle --minify --format=esm --outfile=everything.js --log-level=error
bytes=$(gzip -9c everything.js | wc -c)
echo "Size of the whole library: $bytes bytes compressed (limit: $max_bytes)."
if [ "$bytes" -gt "$max_bytes" ]; then
  echo "Too big." >&2
  exit 1
fi

echo "The package works in an empty project."
