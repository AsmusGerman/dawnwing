import { transformAsync } from '@babel/core'
import jsxCompiler from 'babel-plugin-jsx-dom-expressions'
import type { Plugin } from 'vite'
import { liveContent } from './live-content.ts'

const JSX_FILE = /\.[jt]sx$/

/** Compiles JSX to direct DOM operations. Add it to `plugins` in your Vite config. */
export function dawnwing(): Plugin {
  return {
    name: 'dawnwing',
    enforce: 'pre',

    async transform(code, id) {
      const file = id.split('?')[0]!
      if (!JSX_FILE.test(file) || file.includes('/node_modules/')) return null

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
