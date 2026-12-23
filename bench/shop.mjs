// Build the library and examples/shop, then run bun bench/shop.mjs.
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = await preview({
  root: 'examples/shop', configFile: false, logLevel: 'error',
  preview: { host: '127.0.0.1', port: 0 },
})
let browser
try {
  browser = await chromium.launch()
  const samples = new Map()
  for (let round = 0; round < 6; round++) {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    try {
      await page.goto(server.resolvedUrls.local[0])
      await page.getByRole('link', { name: 'Apple', exact: true }).waitFor({ timeout: 5000 })
      const results = await page.evaluate(async () => {
        const times = {}
        const find = selector => document.querySelector(selector)
        const button = text => [...document.querySelectorAll('button')].find(el => el.textContent.includes(text))
        // Measure the async catalog request independently of automation and navigation.
        const request = performance.getEntriesByType('resource').find(entry => entry.name.endsWith('/products.json'))
        if (!request) throw Error('Missing product request')
        times['Catalog request'] = request.duration
        async function step(name, action, done) {
          const start = performance.now()
          action()
          await new Promise((resolve, reject) => {
            const observer = new MutationObserver(check)
            const timeout = setTimeout(() => {
              observer.disconnect()
              reject(Error('Timed out at ' + name + ' on ' + location.pathname))
            }, 5000)
            function check() {
              if (!done()) return
              clearTimeout(timeout)
              observer.disconnect()
              resolve()
            }
            observer.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true })
            check()
          })
          times[name] = performance.now() - start
        }
        function fill(selector, value) {
          const input = find(selector)
          input.value = value
          input.dispatchEvent(new Event('input', { bubbles: true }))
          input.dispatchEvent(new Event('change', { bubbles: true }))
        }
        await step('Filter and update URL', () => fill('[type=search]', 'Apple'),
          () => location.search.includes('Apple') && document.querySelectorAll('a[href^="/products/"]').length === 1)
        await step('Product route', () => find('a[href="/products/1"]').click(),
          () => location.pathname === '/products/1' && button('Add for'))
        await step('Cart and nested summary', () => button('Add for').click(),
          () => find('aside').textContent.includes('1 × Apple') && button('Check out'))
        await step('Checkout route', () => button('Check out').click(),
          () => location.pathname === '/checkout' && find('form'))
        await step('Required field validation', () => find('form').requestSubmit(),
          () => find('form [role=alert]'))
        fill('[autocomplete=name]', 'Demo')
        fill('[type=email]', 'demo@example.com')
        await Promise.resolve()
        await step('Submit to sending state', () => find('form').requestSubmit(),
          () => find('form [role=status]'))
        await step('Order completion including simulated delay', () => {},
          () => location.pathname === '/thanks' && document.body.textContent.includes('You paid $1.29')
            && find('aside').textContent.includes('Your cart is empty'))
        return times
      })
      if (errors.length) throw Error(errors.join('\n'))
      if (round) for (const [name, time] of Object.entries(results)) {
        if (!samples.has(name)) samples.set(name, [])
        samples.get(name).push(time)
      }
    } finally {
      await page.close()
    }
  }
  console.log('| Production shop in Chromium | Median ms over five fresh pages |')
  console.log('| --- | ---: |')
  for (const [name, values] of samples) console.log('| ' + name + ' | ' + values.sort((a, b) => a - b)[2].toFixed(2) + ' |')
} finally {
  await browser?.close()
  await server.close()
}
