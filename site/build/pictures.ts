/** Takes the pictures of the examples for the start page. Build the site first: `bun run site:build`. */
import { readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { preview } from 'vite'

const root = new URL('..', import.meta.url).pathname
const server = await preview({ root, configFile: false, preview: { port: 0 } })
const address = server.resolvedUrls!.local[0]!
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1200, height: 750 } })

for (const name of ['annual-report', 'arcade', 'earthquakes', 'shop']) {
  // The real map changes every minute, and the tests have a good day of earthquakes.
  if (name === 'earthquakes') {
    const day = await readFile(new URL('../../tests/examples/earthquakes/day.json', import.meta.url), 'utf8')
    await page.clock.setFixedTime(1798022405000)
    await page.route('**/earthquake.usgs.gov/**', (route) =>
      route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: day }),
    )
  }
  await page.goto(`${address}live/${name}/`)
  await page.waitForTimeout(1500)
  if (name === 'shop') {
    for (const index of [0, 1, 1]) await page.getByRole('button', { name: 'Add' }).nth(index).click()
  }
  const png = await page.screenshot()
  // Browsers write WebP, so there is no need for another tool.
  const webp = await page.evaluate(async (base64) => {
    const image = new Image()
    image.src = `data:image/png;base64,${base64}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    canvas.getContext('2d')!.drawImage(image, 0, 0)
    return canvas.toDataURL('image/webp', 0.86).split(',')[1]!
  }, png.toString('base64'))
  await writeFile(new URL(`../src/home/shots/${name}.webp`, import.meta.url), Buffer.from(webp, 'base64'))
  console.log(name)
}
await browser.close()
await server.close()
