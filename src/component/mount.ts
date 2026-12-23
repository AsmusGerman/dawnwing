import { Scope } from '../lifetime/scope'
import { place } from '../render/insert'
import { createAnchor, removeRange } from '../render/renderable'
import type { Component } from './component'

/**
 * Shows `App` at the end of `target` and returns a function that removes it.
 * `setup` runs first: provide app-wide values there.
 *
 * ```ts
 * const unmount = mount(App, document.body, () => provide(Cart, createCart()))
 * ```
 */
export function mount(App: Component, target: Element, setup?: () => void): () => void {
  const scope = new Scope(undefined)
  const start = target.appendChild(createAnchor())
  const end = target.appendChild(createAnchor())

  const unmount = () => {
    scope.dispose()
    // Cleanup can add siblings, so check both anchors after disposing the scope.
    if (target.firstChild === start && target.lastChild === end) target.textContent = ''
    else removeRange(start, end)
  }

  try {
    scope.run(() => {
      setup?.()
      place(target, App({}), end)
    })
  } catch (error) {
    unmount()
    throw error
  }
  return unmount
}
