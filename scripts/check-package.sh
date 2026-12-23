#!/usr/bin/env bash
# Installs the packed library in an empty project and builds a small app with it, as a user would.
# This catches what tests on the source cannot: missing files, wrong exports, broken types.
set -euo pipefail

# Limits for everything Dawnwing has, compressed. Raise them only on purpose.
max_core_bytes=9250
max_bytes_with_router=10750
max_bytes_with_forms=10750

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
  "include": ["main.tsx", "env.d.ts"]
}
JSON
cat > vite.config.ts <<'TS'
import { defineConfig } from 'vite'
import { dawnwing } from 'dawnwing/vite'

export default defineConfig({ plugins: [dawnwing()] })
TS
echo '/// <reference types="dawnwing/client" />' > env.d.ts
echo ':scope { color: teal }' > Card.css
cat > main.tsx <<'TSX'
import { component, css, defineElement, each, mount, signal } from 'dawnwing'
import { form } from 'dawnwing/form'
import { defineRoutes, router } from 'dawnwing/router'
import card from './Card.css?scoped'

const styles = css`
  p { color: teal }
`
const Hello = component<{ name?: string }>(({ name }) => {
  const letters = each(() => [...(name.get() ?? 'you')], (_, index) => index)
  return <div class={styles}><letters.items>{(letter) => <p>{letter.get()}</p>}</letters.items></div>
})
const count = signal(0)
const routes = defineRoutes({ home: '/', letter: '/letters/:name' })
const Pages = component(() => {
  const pages = router(routes)
  return <p><pages.home>Home</pages.home><pages.letter>{(params) => <a href={routes.home()}>{params.get().name}</a>}</pages.letter></p>
})
mount(Pages, document.body)
const Contact = component(() => {
  const contact = form({ email: '' }, async ({ email }) => email.length)
  const { email } = contact.fields
  return (
    <form ref={contact.bind}>
      <input required ref={email.bind} />
      <email.invalid>{(reason) => reason.get()}</email.invalid>
      <contact.failed>Not sent</contact.failed>
    </form>
  )
})
mount(Contact, document.body)
mount(() => <section class={card} />, document.body)

defineElement('hello-dawnwing', Hello, { props: { name: String } })
mount(() => <button onClick={() => count.set(count.get() + 1)}>{count.get()}</button>, document.body)
TSX
echo '<!DOCTYPE html><body><script type="module" src="./main.tsx"></script></body>' > index.html

# The library's types are checked too: skipLibCheck is off.
bun add ./dawnwing.tgz > /dev/null
bun add -d vite@8 typescript@6 > /dev/null
bunx tsc
bunx vite build --logLevel warn
if ! grep -q '@scope' dist/assets/*.css; then
  echo "The styles from a file are missing in the build." >&2
  exit 1
fi

# While developing, every file has to get the same copy of the library. Vite may bundle some of it
# beforehand, and then what our compiler adds comes from another copy.
cat > one-copy.mjs <<'JS'
import { createServer } from 'vite'

const server = await createServer({ logLevel: 'error', server: { port: 0 } })
await server.listen()
const { code } = await server.transformRequest('/main.tsx')
await server.close()
const files = [...code.matchAll(/from "([^"]*dawnwing[^"]*)"/g)].map(([, file]) => file)
if (files.length < 3 || files.some((file) => file.includes('/.vite/deps/'))) {
  console.error('Vite serves more than one copy of the library:', files)
  process.exit(1)
}
JS
node one-copy.mjs

# The command has to run in Node, and to tell a healthy project from a sick one.
node node_modules/.bin/dawnwing doctor
echo "import { signal } from 'dawnwing'; const list = signal([1]); list.get().push(2)" > sick.ts
if node node_modules/.bin/dawnwing doctor sick.ts > /dev/null; then
  echo "The doctor missed a problem." >&2
  exit 1
fi
rm sick.ts

check_size() {
  local name="$1" limit="$2" code="$3"
  echo "$code" > size.ts
  bunx esbuild@0.25 size.ts --bundle --minify --format=esm --outfile=size.js --log-level=error
  local bytes
  bytes=$(gzip -9c size.js | wc -c)
  echo "$name: $bytes bytes compressed (limit: $limit)."
  if [ "$bytes" -gt "$limit" ]; then
    echo "Too big." >&2
    exit 1
  fi
}
core="export * from 'dawnwing'; export * as runtime from 'dawnwing/runtime'"
check_size "The whole library" "$max_core_bytes" "$core"
check_size "With the router" "$max_bytes_with_router" "$core; export * as router from 'dawnwing/router'"
check_size "With forms" "$max_bytes_with_forms" "$core; export * as form from 'dawnwing/form'"

# Report consumer profiles until we have enough runs to set individual budgets.
profile() {
  echo "$2" > profile.ts
  bunx esbuild@0.25 profile.ts --bundle --minify --format=esm --outfile=profile.js --log-level=error
  echo "$1: $(gzip -9nc profile.js | wc -c) bytes compressed"
}
profile "Signals" "export { signal, computed } from 'dawnwing'"
profile "Widget" "export { component, mount, signal } from 'dawnwing'; export { insert, template } from 'dawnwing/runtime'"
profile "Sources" "export { each, resource, boundary, when } from 'dawnwing'"
profile "Router and forms together" "$core; export * as router from 'dawnwing/router'; export * as form from 'dawnwing/form'"

echo "The package works in an empty project."
