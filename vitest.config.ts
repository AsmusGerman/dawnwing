import { playwright } from '@vitest/browser-playwright'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { dawnwing } from './src/compiler/vite.ts'

type BrowserName = 'chromium' | 'firefox' | 'webkit'

/** The browser to test in. CI sets this to run each one; locally Chromium is enough. */
const browser = (process.env.BROWSER_NAME ?? 'chromium') as BrowserName

const source = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  plugins: [dawnwing()],
  resolve: {
    // Compiled JSX imports the package by name; here that is this repository.
    alias: [
      { find: 'dawnwing/runtime', replacement: source('./src/render/runtime.ts') },
      { find: 'dawnwing/router', replacement: source('./src/router/index.ts') },
      { find: 'dawnwing', replacement: source('./src/index.ts') },
    ],
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'page',
          include: ['tests/**/*.test.{ts,tsx}'],
          exclude: ['tests/doctor/**'],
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
        // The doctor reads files, so it runs on the computer and not in a page.
        test: { name: 'doctor', include: ['tests/doctor/**/*.test.ts'], environment: 'node' },
      },
    ],
  },
})
