import { beforeEach, expect, onTestFinished, test, vi } from 'vitest'
import { App } from '../../examples/shop/src/App'
import products from '../../examples/shop/public/products.json'
import { flush } from '../../src'
import { navigate, url } from '../../src/router'
import { render } from '../helpers'

const start = location.href
beforeEach(() => {
  navigate('/', { replace: true })
  return () => navigate(start, { replace: true })
})

function answerWith(...responses: Response[]): void {
  const fetch = vi.spyOn(globalThis, 'fetch')
  for (const response of responses) fetch.mockResolvedValueOnce(response)
  onTestFinished(() => fetch.mockRestore())
}

function open() {
  const page = render(App)
  const click = (name: string) => {
    const button = [...page.host.querySelectorAll('button')].find(
      (button) => (button.getAttribute('aria-label') ?? button.textContent) === name,
    )
    if (!button) throw new Error(`No button "${name}"`)
    button.click()
    flush()
  }
  return { ...page, click }
}

test('search, fill the cart, change it and check out', async () => {
  answerWith(Response.json(products))
  const { click, find, host, text } = open()
  expect(text()).toContain('Loading products')
  await vi.waitFor(() => expect(text()).toContain('Coffee'))

  const search = find<HTMLInputElement>('input')
  search.value = 'fresh'
  search.dispatchEvent(new Event('input'))
  flush()
  expect(host.querySelectorAll('img').length).toBe(3)

  click('Add Apple')
  click('Add Apple')
  click('Add Milk')
  expect(text()).toContain('2 × Apple')
  expect(text()).toContain('Total $5.57')
  expect(document.title).toBe('Shop (3)')

  click('Remove one Apple')
  click('Remove one Milk')
  expect(text()).toContain('1 × Apple')
  expect(text()).not.toContain('× Milk')

  // The cart stays while you look at a product, and so does the search when you go back.
  find<HTMLAnchorElement>('a[href="/products/4"]').click()
  flush()
  expect(text()).toContain('Aged cheddar')
  expect(text()).toContain('1 × Apple')
  click('Add for $5.79')
  const log: string[] = []
  const say = (w: string) => log.push(`${w}: ${location.pathname}${location.search} | ${url.get().pathname}${url.get().search} | imgs ${host.querySelectorAll('img').length} | input ${host.querySelector('input')?.value} | len ${history.length}`)
  say('before'); addEventListener('popstate', () => say('popstate'))
  host.addEventListener('input', (e) => log.push(`INPUT EVENT trusted=${e.isTrusted} type=${(e as InputEvent).inputType} value=${(e.target as HTMLInputElement).value}`), true)
  history.back()
  for (const ms of [0, 20, 100, 500]) { await new Promise((r) => setTimeout(r, ms)); say(`+${ms}`) }
  if (host.querySelectorAll('img').length !== 3) throw new Error('TRACE ' + log.join(' ## '))
  expect(find<HTMLInputElement>('input').value).toBe('fresh')

  click('Remove one Cheese')
  click('Check out')
  expect(text()).toContain('You paid $1.29.')
  expect(document.title).toBe('Shop')
  expect(location.pathname).toBe('/thanks')
})

test('explains a failure and tries again', async () => {
  answerWith(new Response(null, { status: 503 }), Response.json(products))
  const { click, text } = open()
  await vi.waitFor(() => expect(text()).toContain('The shop answered 503'))
  click('Try again')
  await vi.waitFor(() => expect(text()).toContain('Coffee'))
  expect(text()).not.toContain('503')
})

test('an unknown product and an unknown page are explained', async () => {
  answerWith(Response.json(products))
  const { text } = open()
  navigate('/products/99')
  await vi.waitFor(() => expect(text()).toContain('We do not have this product'))
  navigate('/nowhere')
  expect(text()).toContain('There is nothing here')
})
