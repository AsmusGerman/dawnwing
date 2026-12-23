import type { Browser } from 'playwright'

/**
 * bun run bench --memory
 * Look for steady growth across checkpoints. A one-time increase can be a cache
 * or JIT compilation. Repeat under the same Chromium version before investigating.
 */
export async function reportMemory(browser: Browser, url: string, variants: string[]): Promise<void> {
  for (const mode of ['rows', 'mount']) {
    console.log(`\n#### ${mode === 'mount' ? 'Whole table mount and unmount' : 'Row creation and removal'}\n`)
    await sample(browser, mode === 'mount' ? url + '?mount' : url, variants)
  }
}

async function sample(browser: Browser, url: string, variants: string[]): Promise<void> {
  console.log('| Variant | Cycles | JS heap bytes | DOM nodes | Listeners | Documents |')
  console.log('| --- | ---: | ---: | ---: | ---: | ---: |')
  for (const variant of variants) {
    const page = await browser.newPage()
    try {
      await page.goto(url + '#' + variant)
      await page.waitForFunction('typeof window.cycle === "function"')
      const session = await page.context().newCDPSession(page)
      await page.evaluate('cycle()')
      for (let cycles = 0; cycles <= 30; cycles += 10) {
        if (cycles) {
          for (let i = 0; i < 10; i++) await page.evaluate('cycle()')
        }
        await session.send('HeapProfiler.collectGarbage')
        const { usedSize } = await session.send('Runtime.getHeapUsage')
        const { nodes, jsEventListeners, documents } = await session.send('Memory.getDOMCounters')
        console.log(`| ${variant} | ${cycles} | ${usedSize} | ${nodes} | ${jsEventListeners} | ${documents} |`)
      }
    } finally {
      await page.close()
    }
  }
}
