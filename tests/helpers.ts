import { onTestFinished } from 'vitest'
import { mount, type Component } from '../src'
import { navigate } from '../src/router'

/** Collects errors that Dawnwing reports to the page, and stops them from failing the test run. */
export function captureReportedErrors(): string[] {
  const messages: string[] = []
  const onError = (event: ErrorEvent) => {
    messages.push(event.error instanceof Error ? event.error.message : event.message)
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  window.addEventListener('error', onError, { capture: true })
  onTestFinished(() => window.removeEventListener('error', onError, { capture: true }))
  return messages
}

/** An element that is in the page, for one test. */
export function createHost(): HTMLElement {
  const host = document.createElement('div')
  document.body.append(host)
  onTestFinished(() => host.remove())
  return host
}

/** Shows `App`, with its removal handled, and returns what a test needs to look at it. */
export function render(App: Component, setup?: () => void) {
  const host = createHost()
  const unmount = mount(App, host, setup)
  onTestFinished(unmount)
  return {
    host,
    unmount,
    text: () => host.textContent,
    find: <E extends Element = HTMLElement>(selector: string): E => {
      const element = host.querySelector<E>(selector)
      if (!element) throw new Error(`No ${selector} in ${host.innerHTML}`)
      return element
    },
  }
}

/**
 * Starts a test at `/`, and returns to the address of the test frame afterwards.
 *
 * It adds an entry to the history instead of replacing the first one. That one belongs to the
 * frame that the test runs in, and WebKit sometimes restores its original address.
 */
export function startAtRoot(): void {
  const start = location.href
  navigate('/')
  onTestFinished(() => navigate(start))
}
