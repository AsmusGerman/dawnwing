/**
 * Measures how fast the library is, and compares it with another version of it.
 *
 *   bun bench/compare.ts                    only this version
 *   bun bench/compare.ts --base ../main     fails if this one is more than 20% slower
 *
 * Both versions run on the same machine, taking turns, because absolute times say little: they
 * differ more between two machines than between two versions.
 */
import { reportMemory } from './memory'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium, type Browser } from 'playwright'
import { build, preview, type PreviewServer } from 'vite'
import { pathToFileURL } from 'node:url'

const MAX_SLOWDOWN = 1.2
/** Below this, a difference is noise that nobody can notice. In milliseconds. */
const MIN_DIFFERENCE = 0.1
const ROUNDS = 12
/** Browsers only give a page a precise clock if it is isolated from others. */
const PRECISE_CLOCK = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
}
const VARIANTS = ['plain', 'components', 'states', 'selector']

type Samples = Map<string, number[]>

const { values: options } = parseArgs({ options: { memory: { type: 'boolean' }, base: { type: 'string' }, mode: { type: 'string', default: 'full' } } })
const here = resolve(import.meta.dirname, '..')
const output = await mkdtemp(join(tmpdir(), 'dawnwing-bench-'))

async function serve(name: string, library: string): Promise<PreviewServer> {
  const mode = options.mode
  if (mode !== 'full' && mode !== 'runtime' && mode !== 'compiler') throw new Error('Use full, runtime or compiler')
  const compiler = mode === 'runtime' ? here : library
  const { dawnwing } = await import(pathToFileURL(join(compiler, 'src/compiler/vite.ts')).href)
  if (mode === 'compiler') library = here
  console.log(name, { mode, compiler, runtime: library })
  const outDir = join(output, name)
  const alias = [
    { find: 'dawnwing/runtime', replacement: join(library, 'src/render/runtime.ts') },
    { find: 'dawnwing', replacement: join(library, 'src/index.ts') },
  ]
  const shared = { configFile: false, root: join(here, 'bench'), logLevel: 'error' } as const
  await build({
    ...shared,
    plugins: [dawnwing()],
    resolve: { alias },
    build: { outDir, emptyOutDir: true, rollupOptions: { input: join(here, 'bench/index.html') } },
  })
  return preview({ ...shared, build: { outDir }, preview: { port: 0, headers: PRECISE_CLOCK } })
}

/** A new page each time, so that one unlucky start does not decide the result. */
async function sample(browser: Browser, server: PreviewServer, samples: Samples): Promise<void> {
  for (const variant of VARIANTS) {
    const page = await browser.newPage()
    await page.goto(`${server.resolvedUrls!.local[0]}#${variant}`)
    await page.waitForFunction('window.measure')
    const results = (await page.evaluate('measure()')) as Record<string, number>
    await page.close()
    for (const [step, time] of Object.entries(results)) {
      const name = `${step} (${variant})`
      samples.set(name, [...(samples.get(name) ?? []), time])
    }
  }
}

/**
 * The time on a good run: a quarter of the runs were faster. Other work on the machine only ever
 * makes a run slower, so the fast ones say more about the library than the average does.
 */
function typical(values: number[]): number {
  return values.toSorted((a, b) => a - b)[Math.floor(values.length / 4)]!
}

function slowerSteps(current: Samples, base: Samples): string[] {
  return [...current.keys()].filter((step) => {
    const [now, before] = [typical(current.get(step)!), typical(base.get(step)!)]
    return now > before * MAX_SLOWDOWN && now - before > MIN_DIFFERENCE
  })
}

function print(current: Samples, base: Samples | undefined): void {
  console.log(`| Step | ${base ? 'Before | Now | Change' : 'Time'} |`)
  console.log(`|---|${base ? '---|---|---' : '---'}|`)
  for (const [step, times] of current) {
    const now = typical(times)
    if (!base) {
      console.log(`| ${step} | ${now.toFixed(2)} ms |`)
      continue
    }
    const before = typical(base.get(step)!)
    const change = now === before ? 0 : Math.round((now / before - 1) * 100)
    console.log(`| ${step} | ${before.toFixed(2)} ms | ${now.toFixed(2)} ms | ${change > 0 ? '+' : ''}${change}% |`)
  }
}

const browser = await chromium.launch()
const servers: PreviewServer[] = []
try {
  servers.push(await serve('current', here))
  if (options.base) servers.push(await serve('base', resolve(options.base)))

  const run = async () => {
    const current: Samples = new Map()
    const base: Samples | undefined = options.base ? new Map() : undefined
    for (let round = 0; round < ROUNDS; round++) {
      // Take turns, and take turns at going first.
      const order = round % 2 === 0 ? [0, 1] : [1, 0]
      for (const i of order) if (servers[i]) await sample(browser, servers[i], i === 0 ? current : base!)
    }
    print(current, base)
    return base ? slowerSteps(current, base) : []
  }

  if (options.memory) {
    for (const [index, server] of servers.entries()) {
      console.log(index === 0 ? '\n### Current memory\n' : '\n### Base memory\n')
      await reportMemory(browser, server.resolvedUrls!.local[0]!, VARIANTS)
    }
  } else {
    let slower = await run()
    // A busy machine can look like a slow library. Real slowness is there every time, so only steps
    // that are slow in each of three separate measurements count.
    for (let attempt = 2; attempt <= 3 && slower.length > 0; attempt++) {
      console.log(`\nSlower: ${slower.join(', ')}. Measuring again to be sure.\n`)
      const again = await run()
      slower = slower.filter((step) => again.includes(step))
    }
    if (slower.length > 0) {
      console.error(`\nMore than ${Math.round((MAX_SLOWDOWN - 1) * 100)}% slower: ${slower.join(', ')}.`)
      process.exitCode = 1
    }
  }
} finally {
  await browser.close()
  for (const server of servers) await server.close()
  await rm(output, { recursive: true, force: true })
}
