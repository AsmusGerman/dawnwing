import { expect, test, vi } from 'vitest'
import { App } from '../../site/src/App'
import { flush } from '../../src'
import { navigate } from '../../src/router'
import { render, startAtRoot } from '../helpers'

const settle = async () => {
  await new Promise((resolve) => setTimeout(resolve))
  flush()
}

test('the demo shows what its lit lines say', async () => {
  startAtRoot()
  const page = render(App)
  const choose = async (label: string) => {
    ;[...page.host.querySelectorAll('button')].find((it) => it.textContent === label)!.click()
    flush()
    await settle()
  }
  const result = () => page.find('.result').textContent
  const lit = () => [...page.host.querySelectorAll('.shown')].map((it) => it.textContent).join('\n')

  await settle()
  expect(result()).toContain('Bessie, Navigator')
  await choose('sends nobody')
  expect(result()).toBe('Crew0Nobody is on board yet.')
  expect(lit()).toContain('Nobody is on board yet.')
  await choose('fails')
  expect(result()).toBe('CrewThe tower does not answer.')
  expect(lit()).toContain('<crew.error>')
  await choose('takes its time')
  expect(result()).toBe('CrewCalling the tower…')
})

test('an example runs next to its code, and a note opens its line', async () => {
  startAtRoot()
  const page = render(App)
  navigate('/shop')
  expect(page.find<HTMLIFrameElement>('iframe').getAttribute('src')).toBe('/live/shop/')
  await vi.waitFor(() => expect(page.host.querySelector('ol')).not.toBeNull())
  const open = () => [...page.host.querySelectorAll('[aria-current=true]')].map((it) => it.textContent)
  expect(open()).toEqual(['App.tsx'])

  ;[...page.host.querySelectorAll('button')].find((it) => it.textContent === 'The cart is one store')!.click()
  flush()
  expect(open()).toEqual(['cart.store.ts'])
  expect(page.find('.marked').textContent).toContain('export function createCart')
})

test('an address that does not exist leads back to the start', () => {
  startAtRoot()
  const page = render(App)
  for (const address of ['/nothing', '/nothing/at/all']) {
    navigate(address)
    expect(page.find('h1').textContent).toBe('There is nothing here')
    expect(page.find('a').getAttribute('href')).toBe('/')
  }
})
