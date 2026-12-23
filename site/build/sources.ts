import { readdir, readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { createCssVariablesTheme, createHighlighter } from 'shiki'
import type { Plugin } from 'vite'

const EXAMPLES = resolve(import.meta.dirname, '../../examples')
const FOLDER = /^virtual:sources\/([a-z-]+)$/
const FILE = '?highlighted'

/**
 * Code to show in the page, colored while the site is built, so that visitors do not load a highlighter.
 *
 * - `virtual:sources/shop` has all files of an example.
 * - `./People.tsx?highlighted` has the lines of one file.
 */
export function sources(): Plugin {
  const highlighter = createHighlighter({
    themes: [createCssVariablesTheme({ name: 'site', variablePrefix: '--code-' })],
    langs: ['tsx', 'typescript', 'css'],
  })

  async function linesOf(file: string): Promise<string[]> {
    const code = (await readFile(file, 'utf8')).trimEnd()
    const lang = file.endsWith('.tsx') ? 'tsx' : file.endsWith('.css') ? 'css' : 'typescript'
    const { tokens } = (await highlighter).codeToTokens(code, { lang, theme: 'site' })
    return tokens.map((line) =>
      line.map(({ content, color }) => (content.trim() ? `<i style="color:${color}">${escape(content)}</i>` : content)).join(''),
    )
  }

  return {
    name: 'site-sources',
    enforce: 'pre',

    async resolveId(id, importer) {
      if (FOLDER.test(id)) return `\0${id}`
      if (!id.endsWith(FILE)) return null
      const file = await this.resolve(id.replace(FILE, ''), importer, { skipSelf: true })
      return file && `\0highlighted:${file.id}.js`
    },

    async load(id) {
      const file = /^\0highlighted:(.*)\.js$/.exec(id)?.[1]
      if (file) {
        this.addWatchFile(file)
        return `export default ${JSON.stringify(await linesOf(file))}`
      }
      const example = FOLDER.exec(id.slice(1))?.[1]
      if (!example) return null
      const root = join(EXAMPLES, example, 'src')
      const paths = (await readdir(root, { recursive: true }))
        .map((path) => path.replaceAll('\\', '/'))
        .filter((path) => /\.(tsx?|css)$/.test(path) && !path.endsWith('.d.ts'))
      const files = await Promise.all(paths.map(async (path) => ({ path, lines: await linesOf(join(root, path)) })))
      for (const path of paths) this.addWatchFile(join(root, path))
      return `export default ${JSON.stringify(files)}`
    },
  }
}

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
