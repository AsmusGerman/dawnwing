// bun bench/compare-dom.mjs after bun install and bunx playwright install chromium.
import { execFileSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { transformSync } from '@babel/core'
import jsxCompiler from 'babel-plugin-jsx-dom-expressions'
import { chromium } from 'playwright'
import { liveContent } from '../src/compiler/live-content.ts'

/** Each library is the current version, in its production build and with its own compiler. */
const SOLID = '2.0.6'
const SOLID_COMPILER = '2.0.5'
const PREACT = '11.3.0'

function compile(source) {
  return transformSync(source, {
    configFile: false, babelrc: false, parserOpts: { plugins: ['jsx'] },
    plugins: [
      liveContent,
      [jsxCompiler, { moduleName: resolve('src/render/runtime.ts'), generate: 'dom', delegateEvents: false, contextToCustomElements: false }],
    ],
  }).code
}

const adapters = [
  compile(`
    import { signal, flush, mount, component } from ${JSON.stringify(resolve('src/index.ts'))}
    window.engines.Dawnwing = (host, data) => {
      const rows = data.map(n => signal(n))
      const App = component(() => rows.map(row => <span>{row.get()}</span>))
      const stop = mount(App, host)
      flush()
      return { stop, update(changed) {
        for (let i = 0; i < rows.length; i += 10) rows[i].set(changed ? -i - 1 : i)
        flush()
      } }
    }`),
  `
    import { createSignal, DEV, flush } from 'solid-js'
    import { render } from '@solidjs/web'
    if (DEV) throw Error('This is the development build of Solid')
    window.engines.Solid = (host, data) => {
      const rows = data.map(n => createSignal(n))
      const stop = render(() => rows.map(([read]) => <span>{read()}</span>), host)
      flush()
      return { stop, update(changed) {
        for (let i = 0; i < rows.length; i += 10) rows[i][1](changed ? -i - 1 : i)
        flush()
      } }
    }`,
  `import { h, render } from 'preact'
    window.engines.Preact = (host, data) => {
      const draw = () => render(data.map((n, i) => h('span', { key: i }, n)), host)
      draw()
      return { stop: () => render(null, host), update(changed) {
        for (let i = 0; i < data.length; i += 10) data[i] = changed ? -i - 1 : i
        draw()
      } }
    }`,
  `window.engines.Vanilla = (host, data) => {
      const rows = data.map(n => {
        const span = document.createElement('span')
        span.textContent = n
        host.append(span)
        return span
      })
      return { stop: () => host.replaceChildren(), update(changed) {
        for (let i = 0; i < rows.length; i += 10) rows[i].firstChild.data = changed ? -i - 1 : i
      } }
    }`,
]

function measure() {
  if (!crossOriginIsolated) throw Error('A high-resolution timer requires an isolated page')
  const host = document.body.appendChild(document.createElement('div'))
  const names = Object.keys(window.engines)
  const results = Object.fromEntries(names.map(name => [name, [[], [], []]]))
  if (names.length !== 4) throw Error('Missing adapter')
  function verify(previous) {
    const rows = [...host.children]
    if (rows.length !== 500) throw Error('Wrong row count: ' + rows.length)
    rows.forEach((row, i) => {
      const expected = previous && i % 10 === 0 ? -i - 1 : i
      if (row.tagName !== 'SPAN' || row.textContent !== String(expected) || (previous && row !== previous[i])) {
        throw Error('Wrong text or identity at ' + i)
      }
    })
    return rows
  }
  for (let round = 0; round < 40; round++) {
    for (const name of names) {
      const data = Array.from({ length: 500 }, (_, i) => i)
      let start = performance.now()
      const app = window.engines[name](host, data)
      const mount = performance.now() - start
      const rows = verify()
      start = performance.now()
      // Odd count so verification sees the changed values. Every call changes 50 rows.
      for (let pass = 0; pass < 11; pass++) app.update(pass % 2 === 0)
      const update = (performance.now() - start) / 11
      verify(rows)
      start = performance.now()
      app.stop()
      const dispose = performance.now() - start
      if (host.hasChildNodes()) throw Error(name + ' left nodes behind')
      if (round >= 8) [mount, update, dispose].forEach((time, i) => results[name][i].push(time))
    }
    names.push(names.shift())
  }
  return results
}

const cwd = await mkdtemp(join(tmpdir(), 'dw-dom-'))
let browser
try {
  await writeFile(join(cwd, 'package.json'), '{"private":true}')
  const packages = [`solid-js@${SOLID}`, `@solidjs/web@${SOLID}`, `@solidjs/compiler@${SOLID_COMPILER}`, `preact@${PREACT}`]
  execFileSync('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts', ...packages], { cwd })
  const solid = createRequire(join(cwd, 'package.json'))('@solidjs/compiler')
  adapters[1] = solid.transform(adapters[1], { filename: 'solid.jsx' }).code
  for (const [i, source] of adapters.entries()) await writeFile(join(cwd, i + '.js'), source)
  await writeFile(join(cwd, 'main.js'), adapters.map((_, i) => "import './" + i + ".js'").join('\n'))
  execFileSync('bun', ['build', 'main.js', '--target=browser', '--production', '--outfile=bundle.js'], { cwd })
  browser = await chromium.launch()
  const page = await browser.newPage()
  await page.route('https://bench.local/', route => route.fulfill({
    contentType: 'text/html',
    headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' },
    body: '<!doctype html><body><script>window.engines={}</script></body>',
  }))
  await page.goto('https://bench.local/')
  await page.addScriptTag({ path: join(cwd, 'bundle.js'), type: 'module' })
  const results = await page.evaluate(measure)
  console.log(`Chromium ${browser.version()}, Solid ${SOLID}, Preact ${PREACT}. Synchronous DOM work only, no paint. Updates averaged over 11 alternating writes. Preact renders a keyed list, Vanilla retains node references.`)
  console.log('\n| Median ms | Mount 500 | Change 50 | Unmount |')
  console.log('| --- | ---: | ---: | ---: |')
  for (const [name, groups] of Object.entries(results)) {
    const medians = groups.map(times => {
      times.sort((a, b) => a - b)
      return ((times[15] + times[16]) / 2).toFixed(3)
    })
    console.log('| ' + name + ' | ' + medians.join(' | ') + ' |')
  }
} finally {
  await browser?.close()
  await rm(cwd, { recursive: true, force: true })
}
