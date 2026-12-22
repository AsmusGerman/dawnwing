import { onCleanup } from '../lifetime/scope'
import { view, type View } from '../render/view'
import { computed } from '../signals/signals'
import { navigate, syncUrl, url } from './location'
import { matchRoute, type RouteMatch, type RouteParams, type Routes } from './routes'

/** One view per page. Its function receives the parameters from the address. */
export type Pages<Paths extends Record<string, string>> = {
  readonly [Name in keyof Paths]: View<RouteParams<Paths[Name]>>
} & {
  /** Shown when no page has this address. */
  readonly notFound: View<true>
}

/**
 * A source whose states are the pages of an app. Call it in a component.
 *
 * ```tsx
 * const pages = router(routes)
 *
 * <pages.home><Home /></pages.home>
 * <pages.product>{(params) => <Product id={params.get().id} />}</pages.product>
 * <pages.notFound>There is nothing here.</pages.notFound>
 * ```
 *
 * Ordinary links work: `<a href={routes.product({ id: 5 })}>`. Links to other addresses still load
 * the page they point to.
 *
 * When only the parameters change, the page stays and `params` updates.
 */
export function router<Paths extends Record<string, string>>(routes: Routes<Paths>): Pages<Paths> {
  let previous: RouteMatch | undefined
  const current = computed(() => {
    const next = matchRoute(routes, url.get().pathname)
    // Another query or hash is still the same page with the same parameters.
    if (!isSameMatch(previous, next)) previous = next
    return previous
  })

  syncUrl()
  const onClick = (event: MouseEvent) => followLink(event, routes)
  document.addEventListener('click', onClick)
  addEventListener('popstate', syncUrl)
  onCleanup(() => {
    document.removeEventListener('click', onClick)
    removeEventListener('popstate', syncUrl)
  })

  const pages: Record<string, View<never>> = {
    notFound: view(() => (current.get() ? [] : [true])) as View<never>,
  }
  for (const name of Object.keys(routes)) {
    pages[name] = view(() => {
      const match = current.get()
      return match?.name === name ? [match.params] : []
    }) as View<never>
  }
  return pages as unknown as Pages<Paths>
}

function isSameMatch(a: RouteMatch | undefined, b: RouteMatch | undefined): boolean {
  if (!a || !b) return a === b
  return a.name === b.name && Object.keys(b.params).every((name) => a.params[name] === b.params[name])
}

/** Handles a click on a link to one of our pages, and leaves every other click to the browser. */
function followLink(event: MouseEvent, routes: object): void {
  const opensElsewhere = event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey
  if (event.defaultPrevented || opensElsewhere) return

  // The path also finds a link inside a shadow root.
  const link = event.composedPath().find((target) => target instanceof HTMLAnchorElement)
  if (!link?.hasAttribute('href') || link.hasAttribute('download')) return
  if (link.target !== '' && link.target !== '_self') return

  const to = new URL(link.href)
  if (to.origin !== location.origin || !matchRoute(routes, to.pathname)) return
  // The browser handles jumps within the page, and tells us through `popstate`.
  const isJump = to.hash !== '' && to.pathname === location.pathname && to.search === location.search
  if (isJump) return

  event.preventDefault()
  navigate(to.href)
}
