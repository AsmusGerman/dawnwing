import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { component, computed, flush, onCleanup, resource } from '../../src'
import { defineRoutes, navigate, router, url } from '../../src/router'
import { createHost, render } from '../helpers'

const routes = defineRoutes({ home: '/', product: '/products/:id', account: '/account' })

const start = location.href
beforeEach(() => navigate('/', { replace: true }))
afterEach(() => navigate(start, { replace: true }))

/** Waits for the browser to have gone back or forward. */
const travel = async (steps: number) => {
  const arrived = new Promise((resolve) => addEventListener('popstate', resolve, { once: true }))
  history.go(steps)
  await arrived
  flush()
}

/** Clicks, and tells whether the browser would have loaded another page. Never lets it do so. */
function click(element: Element, options: MouseEventInit = {}): 'handled' | 'left to the browser' {
  let result: 'handled' | 'left to the browser' = 'handled'
  const stop = (event: Event) => {
    result = event.defaultPrevented ? 'handled' : 'left to the browser'
    event.preventDefault()
  }
  addEventListener('click', stop, { once: true })
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, ...options }))
  flush()
  return result
}

let setups = 0
let alive = 0
const Product = component<{ id: string }>(({ id }) => {
  setups++
  alive++
  onCleanup(() => alive--)
  return <b>product {id.get()}</b>
})

const App = component(() => {
  const pages = router(routes)
  return (
    <main>
      <nav>
        <a id="to-product" href={routes.product({ id: 1 })}>
          <i>one</i>
        </a>
      </nav>
      <pages.home>home</pages.home>
      <pages.product>{(params) => <Product id={params.get().id} />}</pages.product>
      <pages.account>account</pages.account>
      <pages.notFound>nothing here</pages.notFound>
      <footer>
        <pages.product>{(params) => ` footer for ${params.get().id}`}</pages.product>
      </footer>
    </main>
  )
})

const shown = (host: HTMLElement) => host.textContent!.replace('one', '').trim()

describe('pages', () => {
  test('follow links, navigate and the back button', async () => {
    const { host, find } = render(App)
    expect(shown(host)).toBe('home')

    expect(click(find('i'))).toBe('handled')
    expect(location.pathname).toBe('/products/1')
    expect(shown(host)).toBe('product 1 footer for 1')

    navigate(routes.account())
    expect(shown(host)).toBe('account')
    await travel(-1)
    expect(shown(host)).toBe('product 1 footer for 1')
    await travel(1)
    expect(shown(host)).toBe('account')

    navigate('/nowhere')
    expect(shown(host)).toBe('nothing here')
  })

  test('stay when only the parameters change, and are cleaned up when left', () => {
    const { find, unmount } = render(App)
    navigate(routes.product({ id: 1 }))
    const element = find('b')
    setups = 0
    navigate(routes.product({ id: 2 }))
    expect(find('b')).toBe(element)
    expect([element.textContent, setups, alive]).toEqual(['product 2', 0, 1])
    navigate('/')
    expect(alive).toBe(0)
    unmount()
    navigate(routes.product({ id: 3 }))
    expect(alive).toBe(0)
  })

  test('replace does not add to the history, nor does going to the same place', () => {
    render(App)
    navigate(routes.account())
    const { length } = history
    navigate(routes.product({ id: 1 }), { replace: true })
    navigate(routes.product({ id: 1 }))
    expect(history.length).toBe(length)
    expect(location.pathname).toBe('/products/1')
  })
})

describe('links', () => {
  test('that are not for this app are left to the browser', () => {
    const { host } = render(App)
    const link = (attributes: string) => {
      const box = document.createElement('div')
      box.innerHTML = `<a ${attributes}>x</a>`
      host.append(box)
      return box.firstElementChild!
    }
    const left = 'left to the browser'
    expect(click(link('href="/account"'))).toBe('handled')
    expect(click(link('href="/wp-admin"'))).toBe(left)
    expect(click(link('href="https://example.com/account"'))).toBe(left)
    expect(click(link('href="mailto:a@example.com"'))).toBe(left)
    expect(click(link('href="/account" target="_blank"'))).toBe(left)
    expect(click(link('href="/account" download'))).toBe(left)
    expect(click(link(''))).toBe(left)
    for (const key of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey']) {
      expect(click(link('href="/"'), { [key]: true })).toBe(left)
    }
    expect(click(link('href="/account#part"'))).toBe(left)
    expect(location.pathname).toBe('/account')
  })

  test('are left alone once the app is gone', () => {
    const { unmount } = render(App)
    unmount()
    const host = createHost()
    host.innerHTML = '<a href="/account">x</a>'
    expect(click(host.firstElementChild!)).toBe('left to the browser')
  })
})

test('the query is a signal, and changing it does not touch the page', () => {
  const { host, find } = render(
    component(() => {
      const search = computed(() => url.get().searchParams.get('search') ?? 'none')
      return [<App />, <em>{search.get()}</em>, <u>{url}</u>]
    }),
  )
  navigate(routes.product({ id: 1 }))
  setups = 0
  const page = find('b')
  navigate('?search=apple', { replace: true })
  flush()
  expect(find('em').textContent).toBe('apple')
  expect(find('u').textContent).toBe(location.href)
  expect(find('b')).toBe(page)
  expect(setups).toBe(0)
  expect(host.textContent).toContain('product 1')
})

test('a new page starts at the top, or at the part in the address', () => {
  const { host } = render(App)
  const tall = document.createElement('div')
  tall.style.height = '5000px'
  const part = document.createElement('div')
  part.id = 'part'
  host.append(tall, part)
  const below = document.createElement('div')
  below.style.height = '5000px'
  host.append(below)

  scrollTo(0, 300)
  navigate('?filter=1', { replace: true })
  expect(scrollY).toBe(300)
  navigate(routes.account())
  expect(scrollY).toBe(0)
  expect(() => navigate('/account#%')).not.toThrow()
  navigate(routes.product({ id: 1 }) + '#part')
  expect(Math.abs(part.getBoundingClientRect().top)).toBeLessThan(2)
})

test('two routers can share an address: one for the site, one for a section', () => {
  const site = defineRoutes({ settings: '/settings/*section' })
  const sections = defineRoutes({ profile: '/settings/profile', billing: '/settings/billing' })
  let layouts = 0
  const Settings = component(() => {
    layouts++
    const pages = router(sections)
    return (
      <section>
        settings: <pages.profile>profile</pages.profile>
        <pages.billing>billing</pages.billing>
      </section>
    )
  })
  const { text } = render(
    component(() => {
      const pages = router(site)
      return (
        <pages.settings>
          <Settings />
        </pages.settings>
      )
    }),
  )
  navigate(sections.profile())
  expect(text()).toBe('settings: profile')
  navigate(sections.billing())
  expect(text()).toBe('settings: billing')
  expect(layouts).toBe(1)
})

test('a page can be loaded only when someone goes there', async () => {
  let loads = 0
  const importAdmin = async () => (loads++, { Admin: component<{ id: string }>(({ id }) => <b>admin {id.get()}</b>) })
  const AdminPage = component<{ id: string }>(({ id }) => {
    const page = resource(() => true, importAdmin)
    return [<page.loading>loading</page.loading>, <page.data>{(module) => module.get().Admin({ id })}</page.data>]
  })
  const { text } = render(
    component(() => {
      const pages = router(routes)
      return <pages.product>{(params) => <AdminPage id={params.get().id} />}</pages.product>
    }),
  )
  expect(loads).toBe(0)
  navigate(routes.product({ id: 1 }))
  expect(text()).toBe('loading')
  await vi.waitFor(() => expect(text()).toBe('admin 1'))
  navigate(routes.product({ id: 2 }))
  expect(text()).toBe('admin 2')
  expect(loads).toBe(1)
})
