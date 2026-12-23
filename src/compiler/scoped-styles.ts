import { readFile } from 'node:fs/promises'
import { relative } from 'node:path'
import type { Plugin } from 'vite'
import { scopeStyles, styleName } from '../platform/style-name.ts'

const ASKED = /\.(css|scss|sass|less|styl|stylus|pcss|postcss)\?scoped$/
// Not a CSS name at the end, because Vite would take our module for a style sheet.
const MODULE = /^\0dawnwing-scoped:(.*)\.js$/
const SHEET = /[?&]dawnwing-scope=([\w-]+)/

/**
 * `import styles from './Card.css?scoped'` gives a class name, as `css` does. The styles stay a normal
 * file for Vite: with hot updates, Sass, PostCSS, and a real .css file in the build.
 */
export function scopedStyles(): Plugin {
  let root = ''
  let isBuild = false

  return {
    name: 'dawnwing:scoped-styles',

    configResolved(config) {
      root = config.root
      isBuild = config.command === 'build'
    },

    resolveId: {
      order: 'pre',
      async handler(source, importer) {
        if (!ASKED.test(source)) return null
        const file = await this.resolve(source.replace('?scoped', ''), importer, { skipSelf: true })
        return file && `\0dawnwing-scoped:${file.id}.js`
      },
    },

    async load(id) {
      const file = MODULE.exec(id)?.[1]
      if (!file) return null
      const place = relative(root, file).replaceAll('\\', '/')
      // The same name after each change lets Vite swap only the sheet. In a build, the text counts too:
      // two widgets on one page may both have a `src/Card.css`.
      const name = styleName(isBuild ? `${place}\n${await readFile(file, 'utf8')}` : place)
      if (isBuild) this.addWatchFile(file)
      return `import ${JSON.stringify(`${file}?dawnwing-scope=${name}`)}\nexport default ${JSON.stringify(name)}`
    },

    // Runs after Vite has turned Sass and `@import` into plain CSS, and before it becomes a sheet.
    transform(code, id) {
      const name = SHEET.exec(id)?.[1]
      return name ? { code: scopeStyles(name, code), map: null } : null
    },
  }
}
