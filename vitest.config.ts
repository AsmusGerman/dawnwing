import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

type BrowserName = 'chromium' | 'firefox' | 'webkit'

/** The browser to test in. CI sets this to run each one; locally Chromium is enough. */
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}
const browser = (env.BROWSER_NAME ?? 'chromium') as BrowserName

export default defineConfig({
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    browser: {
      enabled: true,
      headless: true,
      screenshotFailures: false,
      provider: playwright(),
      instances: [{ browser }],
    },
  },
})
