import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, createServer, type InlineConfig } from 'vite'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { dawnwing } from '../../src/compiler/vite.ts'

let root: string
const write = (file: string, text: string) => writeFile(join(root, file), text)

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'dawnwing-styles-'))
  await mkdir(join(root, 'src'))
  await write('src/main.ts', "import styles from './Card.css?scoped'\ndocument.body.className = styles")
  await write('src/Card.css', ':scope { padding: 1px } p { color: teal; & b { color: red } }')
  await write('index.html', '<script type="module" src="/src/main.ts"></script>')
})
afterEach(() => rm(root, { recursive: true }))

const config = (): InlineConfig => ({ root, configFile: false, logLevel: 'error', plugins: [dawnwing()] })

async function buildIt(): Promise<{ css: string; js: string }> {
  const result = await build({ ...config(), build: { write: false, minify: true } })
  const { output } = (Array.isArray(result) ? result[0]! : result) as { output: { fileName: string; code?: string; source?: unknown }[] }
  return {
    css: output.filter(({ fileName }) => fileName.endsWith('.css')).map(({ source }) => String(source)).join(''),
    js: output.map(({ code }) => code ?? '').join(''),
  }
}
const nameIn = (text: string) => /dawnwing-\w+/.exec(text)?.[0]

test('a build has a real .css file, and the page only gets the name', async () => {
  const { css, js } = await buildIt()
  expect(css).toMatch(/^@scope ?\(\.dawnwing-\w+\) ?to ?\(:scope \[class\*="?dawnwing-"?\]\)/)
  expect(css).toContain('padding:1px')
  expect(js).not.toContain('teal')
  expect(nameIn(js)).toBe(nameIn(css))
})

test('in a build, other styles in a file of the same name get another name', async () => {
  const first = nameIn((await buildIt()).css)
  expect(nameIn((await buildIt()).css)).toBe(first)
  await write('src/Card.css', 'p { color: red }')
  expect(nameIn((await buildIt()).css)).not.toBe(first)
})

test('while you develop, the name stays, so that only the sheet is swapped', async () => {
  const server = await createServer({ ...config(), server: { middlewareMode: true, ws: false }, appType: 'custom' })
  try {
    const get = async (url: string) => (await server.transformRequest(url.replace('/@id/__x00__', '\0')))!.code
    const moduleUrl = /from "([^"]*Card\.css[^"]*)"/.exec(await get('/src/main.ts'))![1]!
    const module = await get(moduleUrl)
    const sheetUrl = /import "([^"]*Card\.css[^"]*)"/.exec(module)![1]!
    const sheet = await get(sheetUrl)
    expect(sheet).toContain('teal')
    expect(sheet).toContain('import.meta.hot.accept')
    expect(nameIn(sheet)).toBe(nameIn(module))

    await write('src/Card.css', 'p { color: orange }')
    server.moduleGraph.invalidateAll()
    expect(nameIn(await get(moduleUrl))).toBe(nameIn(module))
    expect(await get(sheetUrl)).toContain('orange')
  } finally {
    await server.close()
  }
})

test('says which file is missing', async () => {
  await rm(join(root, 'src/Card.css'))
  await expect(buildIt()).rejects.toThrow('Card.css')
})
