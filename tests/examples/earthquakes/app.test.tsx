import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../../examples/earthquakes/src/App'
import { flush } from '../../../src'
import { render } from '../../helpers'
// What USGS answered for `4.5_day` on 23 December 2026, with only the properties that we use.
import day from './day.json'

const NOW = 1798022405000

const quake = (id: string, magnitude: number | null, more: { place?: string; type?: string; tsunami?: number } = {}) => ({
  type: 'Feature',
  id,
  properties: {
    mag: magnitude,
    place: `1 km N of ${id}, Testland`,
    time: NOW - 30_000,
    type: 'earthquake',
    felt: null,
    alert: null,
    tsunami: 0,
    status: 'automatic',
    url: `https://earthquake.usgs.gov/${id}`,
    ...more,
  },
  geometry: { type: 'Point', coordinates: [142, 39, 35] },
})

const answer = (...first: object[]) => Response.json({ ...day, features: [...first, ...day.features] })

let request = vi.spyOn(globalThis, 'fetch')

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['setInterval', 'clearInterval', 'Date'] })
  request = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => answer())
})

afterEach(() => {
  vi.useRealTimers()
  request.mockRestore()
})

const settle = async () => {
  for (let round = 0; round < 5; round++) await new Promise((resolve) => setTimeout(resolve))
  flush()
}

async function open() {
  const page = render(App)
  await settle()
  const list = () => [...page.host.querySelectorAll('li button')].map((it) => it.querySelector('span')!.firstChild!.textContent)
  const press = (name: string) => {
    const button = [...page.host.querySelectorAll('button')].find((it) => it.textContent!.includes(name))
    if (!button) throw new Error(`No button "${name}"`)
    button.click()
    flush()
  }
  const choose = (label: string, value: string) => {
    const select = page.find<HTMLSelectElement>(`[aria-label="${label}"]`)
    select.value = value
    select.dispatchEvent(new Event('change'))
    flush()
  }
  const pass = async (seconds: number) => {
    vi.advanceTimersByTime(seconds * 1000)
    flush()
    await settle()
  }
  const asked = () => request.mock.calls.map(([url]) => String(url).split('/').at(-1))
  const headline = () => page.find('.side h2').textContent
  return { ...page, list, press, choose, pass, asked, headline }
}

test('shows what USGS answers', async () => {
  const { headline, list, asked, host } = await open()
  expect(asked()).toEqual(['2.5_day.geojson'])
  expect(headline()).toBe('11 earthquakes. The strongest was 5.4, 120 km S of Akureyri, Iceland.')
  expect(list().slice(0, 2)).toEqual(['99 km E of La Tirana, Chile', 'south of the Fiji Islands'])
  expect(host.querySelector('.leaflet-container canvas')).not.toBeNull()
})

test('checks again every minute, and points out what is new', async () => {
  const { pass, asked, list, find, host } = await open()
  const first = host.querySelector('li')
  request.mockImplementation(async () => answer(quake('fresh', 6.1)))
  await pass(59)
  expect(asked().length).toBe(1)
  await pass(2)
  expect(asked().length).toBe(2)
  expect(list()[0]).toBe('1 km N of fresh, Testland')
  expect(host.querySelectorAll('em').length).toBe(1)
  expect(host.querySelectorAll('.ripple').length).toBe(1)
  expect(find('[role=status]').textContent).toBe('One new earthquake')
  // The rows that were there stay, and so would the focus.
  expect(host.querySelectorAll('li')[1]).toBe(first)

  await pass(61)
  expect(host.querySelectorAll('em, .ripple').length).toBe(0)
})

test('keeps what it knows when the connection fails, and tries again', async () => {
  const { pass, asked, find, list, host, press } = await open()
  request.mockImplementation(async () => {
    throw new TypeError('Failed to fetch')
  })
  await pass(61)
  expect(find('[role=alert]').textContent).toContain('We could not reach USGS. Check your connection.')
  expect(find('[role=alert]').textContent).toContain('You see what we knew at')
  expect(list().length).toBe(11)
  request.mockImplementation(async () => new Response('', { status: 503 }))
  await pass(21)
  expect(asked().length).toBe(3)
  expect(find('[role=alert]').textContent).toContain('USGS answered with an error (503).')
  request.mockImplementation(async () => answer())
  press('Check now')
  await settle()
  expect(host.querySelector('[role=alert]')).toBeNull()
})

test('does not check while it is paused', async () => {
  const { press, pass, asked, find } = await open()
  press('Pause')
  await pass(300)
  expect(asked().length).toBe(1)
  expect(find('.live').textContent).toContain('Paused')
  press('Continue')
  await settle()
  expect(asked().length).toBe(2)
})

test('choosing one shows its details, until it is closed', async () => {
  const { press, find, host, headline } = await open()
  press('Agrón')
  const details = () => find('[aria-label="The chosen earthquake"]').textContent!
  expect(details()).toContain('4.8 Light')
  expect(details()).toContain('37.04° N, 3.85° W')
  expect(details()).toContain('22 people who reported it')
  expect(details()).not.toContain('tsunami')
  expect(host.querySelectorAll('[aria-pressed=true]').length).toBe(1)
  press('Close')
  expect(headline()).toContain('11 earthquakes')
  press('Akureyri')
  expect(details()).toContain('Green, little or none')
})

test('filters by place, period and strength', async () => {
  const { find, list, choose, asked, headline, text } = await open()
  const search = find<HTMLInputElement>('input[type=search]')
  const look = (words: string) => {
    search.value = words
    search.dispatchEvent(new Event('input'))
    flush()
  }
  look('CHILE')
  expect(list()).toEqual(['99 km E of La Tirana, Chile'])
  expect(headline()).toBe('One earthquake: 4.6, 99 km E of La Tirana, Chile.')
  look('atlantis')
  expect(text()).toContain('No earthquake has “atlantis” in its place')
  look('')

  choose('Strength', 'all')
  choose('Period', 'month')
  await settle()
  // All of a month is too much, so it takes the next level.
  expect(asked().at(-1)).toBe('2.5_month.geojson')
  expect(find<HTMLSelectElement>('[aria-label=Strength]').value).toBe('2.5')
})

test('leaves out explosions, and what has no magnitude yet', async () => {
  request.mockImplementation(async () =>
    answer(quake('quarry', 2, { type: 'quarry blast' }), quake('unknown', null), quake('sea', 7.2, { tsunami: 1 })),
  )
  const { list, press, text } = await open()
  expect(list().length).toBe(12)
  press('of sea, Testland')
  expect(text()).toContain('That does not mean there was one')
})

test('the timeline can be used with the keyboard', async () => {
  const { find, press, headline } = await open()
  const timeline = find('.time svg')
  const key = (name: string) => {
    timeline.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))
    flush()
  }
  key('ArrowLeft')
  key('ArrowLeft')
  expect(find('.tip').textContent).toBe('4.9 south of the Fiji Islands')
  key('Enter')
  expect(find('.side h2').textContent).toBe('south of the Fiji Islands')
  press('Close')
  expect(headline()).toContain('11 earthquakes')
})
