import type { Browser } from 'playwright'

/**
 * bun run bench --memory
 * Look for steady growth across checkpoints. A one-time increase can be a cache
 * or JIT compilation. Repeat under the same Chromium version before investigating.
 */
export async function reportMemory(browser: Browser, url: string, variants: string[]): Promise<void> {
  await profileGraph(browser, url)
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

// Sample short-lived allocations as well as survivors. These are estimates for the
// whole page during the workload, not exact counts or a measurement of leaked bytes.
async function profileGraph(browser: Browser, url: string): Promise<void> {
  const page = await browser.newPage()
  try {
    await page.goto(url + '?mount#plain')
    await page.evaluate('graphCycle()')
    const session = await page.context().newCDPSession(page)
    await session.send('HeapProfiler.collectGarbage')
    const before = await session.send('Runtime.getHeapUsage')
    await session.send('HeapProfiler.startSampling', {
      samplingInterval: 8192,
      includeObjectsCollectedByMajorGC: true,
      includeObjectsCollectedByMinorGC: true,
    })
    await page.evaluate('for (let i = 0; i < 30; i++) graphCycle()')
    const { profile } = await session.send('HeapProfiler.stopSampling')
    await session.send('HeapProfiler.collectGarbage')
    const after = await session.send('Runtime.getHeapUsage')
    const bytes = profile.samples.reduce((sum, sample) => sum + sample.size, 0)
    console.log('\n#### Computed graphs (30 × 1,000 lazy nodes, five reads each)\n')
    console.log(`Sampled allocations ~${bytes} bytes. Post-GC heap change ${after.usedSize - before.usedSize} bytes.\n`)
  } finally {
    await page.close()
  }
}
