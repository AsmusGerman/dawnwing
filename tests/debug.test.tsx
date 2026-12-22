import { expect, test } from 'vitest'
import { component, each, flush } from '../src'
import { defineRoutes, navigate, router, url } from '../src/router'
import { render } from './helpers'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
test('native history only', async () => {
  const log: string[] = []
  history.replaceState(null, '', '/n0'); history.replaceState(null, '', '/n0?search=x'); history.pushState(null, '', '/n1')
  addEventListener('popstate', () => log.push(`pop ${location.href} state=${JSON.stringify(history.state)}`), { once: true })
  history.back(); log.push(`sync ${location.href}`); await wait(300); log.push(`later ${location.href}`)
  expect(log).toEqual([])
})
for (const typed of [false, true]) test(`router, input ${typed}`, async () => {
  const log: string[] = []; const say = (w: string) => log.push(`${w}: loc=${location.pathname + location.search} url=${url.get().pathname + url.get().search} n=${document.querySelectorAll('i').length} input=${document.querySelector('input')?.value}`)
  navigate('/', { replace: true })
  const routes = defineRoutes({ home: '/', p: '/p/:id' })
  const App = component(() => {
    const pages = router(routes)
    const list = each(() => ['a', 'b', 'c'].filter((x) => x.includes(url.get().searchParams.get('search') ?? '')), (x) => x)
    return [<pages.home>{() => [<input type="search" value={url.get().searchParams.get('search') ?? ''} onInput={(e) => { log.push('INPUT EVENT ' + e.currentTarget.value); navigate(routes.home({ query: { search: e.currentTarget.value || undefined } }), { replace: true }) }} />, <list.items>{(x) => <i>{x.get()}</i>}</list.items>]}</pages.home>, <pages.p>{(p) => p.get().id}</pages.p>]
  })
  render(App); say('start')
  if (typed) { const input = document.querySelector('input')!; input.value = 'b'; input.dispatchEvent(new Event('input')); flush() } else { navigate('/?search=b', { replace: true }); flush() }
  say('searched'); navigate('/p/1'); say('page')
  addEventListener('popstate', () => say('popstate'), { once: true })
  history.back(); say('sync'); for (const ms of [0, 50, 300]) { await wait(ms); flush(); say(`+${ms}`) }
  expect(log).toEqual([])
})
