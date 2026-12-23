import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../../examples/arcade/src/App'
import { isSoundOn } from '../../../examples/arcade/src/shared/sound'
import { flush } from '../../../src'
import { captureReportedErrors, render, startAtRoot } from '../../helpers'

beforeEach(() => isSoundOn.set(false))
afterEach(() => localStorage.clear())

/** Not every browser on every computer can draw this. Then, the page has to say so. */
const canDraw = document.createElement('canvas').getContext('webgl2') !== null

async function open(name: string) {
  startAtRoot()
  const page = render(App)
  const link = [...page.host.querySelectorAll('a')].find((it) => it.textContent!.includes(name))!
  link.click()
  flush()
  await vi.waitFor(() => expect(page.host.querySelector('canvas, [role=alert]')).not.toBeNull(), { timeout: 15_000 })
  const press = (text: string) => {
    const button = [...page.host.querySelectorAll('button')].find((it) => it.textContent!.includes(text))
    if (!button) throw new Error(`No button "${text}"`)
    button.click()
    flush()
  }
  const goHome = () => {
    page.find<HTMLAnchorElement>('header a').click()
    flush()
  }
  return { ...page, press, goHome }
}

test('the start page has a door to each game', () => {
  startAtRoot()
  const { host } = render(App)
  expect([...host.querySelectorAll('h2')].map((it) => it.textContent)).toEqual(['Paper Plane', 'Tide Pool', 'Night Shift'])
})

test('Paper Plane takes off, crashes and starts again', { timeout: 30_000 }, async () => {
  const page = await open('Paper Plane')
  page.press('Take off')
  expect(page.find('.score').textContent).toBe('0')
  await vi.waitFor(() => expect(page.host.textContent).toContain('Fly again'), { timeout: 15_000 })
  await new Promise((resolve) => setTimeout(resolve, 500))
  page.press('Fly again')
  expect(page.host.textContent).toContain('Take off')
  page.goHome()
  expect(page.host.querySelector('canvas')).toBeNull()
})

test.runIf(canDraw)('Tide Pool can be left at any time', { timeout: 30_000 }, async () => {
  const errors = vi.fn()
  addEventListener('error', errors)
  const page = await open('Tide Pool')
  expect(page.host.textContent).toContain('20')
  page.goHome()
  await new Promise((resolve) => setTimeout(resolve, 300))
  expect(errors).not.toHaveBeenCalled()
  removeEventListener('error', errors)
})

test.runIf(canDraw)('Night Shift runs, pauses and goes on', { timeout: 30_000 }, async () => {
  const page = await open('Night Shift')
  page.press('Clock in')
  dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', cancelable: true }))
  await vi.waitFor(() => expect(page.find('.status').textContent).toContain('Charge19'))
  dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }))
  dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  flush()
  page.press('Back to work')
  expect(page.host.textContent).not.toContain('Coffee break')
  page.goHome()
  expect(page.host.querySelector('canvas')).toBeNull()
})

test('without WebGL, Night Shift says so instead of staying black', { timeout: 30_000 }, async () => {
  captureReportedErrors()
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    const page = await open('Night Shift')
    expect(page.find('[role=alert]').textContent).toContain('Night Shift had to stop')
  } finally {
    getContext.mockRestore()
    log.mockRestore()
  }
})
