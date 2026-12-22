import { flush } from '../signals/queue'
import { computed, signal, untracked, type ReadonlySignal } from '../signals/signals'
import { decode } from './routes'

const current = signal(readLocation())

/**
 * The address of the page, as a signal. For what is not part of a route, such as the query:
 *
 * ```ts
 * const search = computed(() => url.get().searchParams.get('search') ?? '')
 * ```
 */
export const url: ReadonlySignal<URL> = computed(() => current.get())

function readLocation(): URL {
  return new URL(typeof location === 'undefined' ? 'http://localhost/' : location.href)
}

/** Catches up with the browser, after it changed the address itself. */
export function syncUrl(): void {
  const next = readLocation()
  if (next.href !== untracked(() => current.get()).href) current.set(next)
}

export interface NavigateOptions {
  /** Replaces the current entry in the history, so that "back" skips it. */
  replace?: boolean
}

/**
 * Goes to an address without loading the page again.
 *
 * ```ts
 * navigate(routes.product({ id: 5 }))
 * navigate(`?search=${encodeURIComponent(text)}`, { replace: true })
 * ```
 */
export function navigate(href: string, options: NavigateOptions = {}): void {
  const from = readLocation()
  const to = new URL(href, from)
  if (to.origin !== from.origin) {
    location.assign(to)
    return
  }

  // As browsers do: going where you already are does not add to the history.
  if (options.replace || to.href === from.href) history.replaceState(history.state, '', to)
  else history.pushState(null, '', to)
  syncUrl()

  if (to.pathname !== from.pathname || to.hash !== '') {
    // The new page has to be there before we can scroll to a part of it.
    flush()
    scrollToStart(to.hash)
  }
}

function scrollToStart(hash: string): void {
  const target = hash === '' ? null : document.getElementById(decode(hash.slice(1)))
  if (target) target.scrollIntoView()
  else scrollTo(0, 0)
}
