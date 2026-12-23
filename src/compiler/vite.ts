import { transformAsync } from '@babel/core'
import jsxCompiler from 'babel-plugin-jsx-dom-expressions'
import type { Plugin } from 'vite'
import { examine } from '../doctor/examine.ts'
import { describe } from '../doctor/report.ts'
import { liveContent } from './live-content.ts'
import { scopedStyles } from './scoped-styles.ts'

const JSX_FILE = /\.[jt]sx$/
const CODE_FILE = /\.[jt]sx?$/

export interface DawnwingOptions {
  /** Shows the problems that the doctor finds, while you develop. On unless you turn it off. */
  doctor?: boolean
}

/** Compiles JSX to direct DOM operations, and scopes styles. Add it to `plugins` in your Vite config. */
export function dawnwing(options: DawnwingOptions = {}): Plugin[] {
  return [compiler(options), scopedStyles()]
}

function compiler({ doctor = true }: DawnwingOptions): Plugin {
  let isDeveloping = false

  return {
    name: 'dawnwing',
    enforce: 'pre',

    config: () => ({
      optimizeDeps: {
        // Vite looks for dependencies before our transform runs, so it would bundle what you import
        // and not what we add. Then there are two copies of the library, and tags do not work.
        exclude: ['dawnwing'],
        // Without this, and without a tsconfig.json, it takes the tags for React's and complains
        // that React is missing.
        rolldownOptions: { transform: { jsx: 'preserve' } },
      },
    }),

    configResolved(config) {
      isDeveloping = config.command === 'serve' && config.mode !== 'test'
    },

    async transform(code, id) {
      const file = id.split('?')[0]!
      if (!CODE_FILE.test(file) || file.includes('/node_modules/')) return null

      if (doctor && isDeveloping) {
        for (const problem of examine(file, code)) this.warn(`\n${describe(problem, code)}\n`)
      }
      if (!JSX_FILE.test(file)) return null

      const result = await transformAsync(code, {
        filename: file,
        babelrc: false,
        configFile: false,
        sourceMaps: true,
        parserOpts: { plugins: ['jsx', 'typescript'] },
        plugins: [
          liveContent,
          [
            jsxCompiler,
            {
              moduleName: 'dawnwing/runtime',
              generate: 'dom',
              delegateEvents: false,
              contextToCustomElements: false,
              // `{open.get() ? <Menu /> : null}` keeps the menu while `open` stays truthy.
              wrapConditionals: true,
            },
          ],
        ],
      })
      return result?.code ? { code: result.code, map: result.map } : null
    },
  }
}
