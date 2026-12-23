import { playwright } from '@vitest/browser-playwright'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { sources } from './site/build/sources.ts'
import { dawnwing } from './src/compiler/vite.ts'

type BrowserName = 'chromium' | 'firefox' | 'webkit'

/** The browser to test in. CI sets this to run each one; locally Chromium is enough. */
const browser = (process.env.BROWSER_NAME ?? 'chromium') as BrowserName

const source = (path: string) => fileURLToPath(new URL(path, import.meta.url))

/** `import … from '../src?copy'` gives a second copy of everything, as in another bundle. */
const secondCopy: Plugin = {
  name: 'second-copy',
  enforce: 'pre',
  async resolveId(id, importer, options) {
    const isCopy = id.endsWith('?copy') || (importer?.endsWith('?copy') && id.startsWith('.'))
    if (!isCopy) return null
    const file = await this.resolve(id.replace('?copy', ''), importer?.replace('?copy', ''), { ...options, skipSelf: true })
    return file && `${file.id}?copy`
  },
}

export default defineConfig({
  plugins: [secondCopy, dawnwing(), sources()],
  resolve: {
    // Compiled JSX imports the package by name; here that is this repository.
    alias: [
      { find: 'dawnwing/runtime', replacement: source('./src/render/runtime.ts') },
      { find: 'dawnwing/router', replacement: source('./src/router/index.ts') },
      { find: 'dawnwing/form', replacement: source('./src/form/index.ts') },
      { find: 'dawnwing', replacement: source('./src/index.ts') },
    ],
  },
  optimizeDeps: {
    // The games of the arcade load their libraries late. Found late, they would reload a running test.
    entries: ['tests/!(doctor|build)/**/*.test.{ts,tsx}', 'examples/arcade/src/*/*Game.tsx'],
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'page',
          include: ['tests/**/*.test.{ts,tsx}'],
          exclude: ['tests/doctor/**', 'tests/build/**'],
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            provider: playwright(),
            instances: [{ browser }],
          },
        },
      },
      {
        // The doctor and the Vite plugin run on the computer and not in a page.
        test: { name: 'tools', include: ['tests/{doctor,build}/**/*.test.ts'], environment: 'node' },
      },
    ],
  },
})
