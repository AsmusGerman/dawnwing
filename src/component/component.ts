import { enterScope, leaveScope, requireScope, Scope } from '../lifetime/scope'
import type { Renderable } from '../render/renderable'
import { afterUpdates } from '../signals/queue'
import { pauseTracking, resumeTracking } from '../signals/signals'
import { createProps, type Props, type PropsInput } from './props'

export type Component<P = {}> = (props: PropsInput<P>) => Renderable

class ComponentScope extends Scope {
  // Undefined before registration, null once setup has finished.
  #callbacks: (() => void)[] | undefined | null

  /** Waits until the content is in the page. Children finish first, so they are called first. */
  ready(): void {
    const pending = this.#callbacks
    this.#callbacks = null
    if (pending) for (const callback of pending) this.schedule(callback)
  }

  schedule(callback: () => void): void {
    if (this.#callbacks !== null) {
      ;(this.#callbacks ??= []).push(callback)
      return
    }
    afterUpdates(() => {
      if (this.isDisposed) return
      try {
        this.run(callback)
      } catch (error) {
        this.fail(error)
      }
    })
  }
}

/**
 * Defines a component. `setup` runs once for each time the component is used, and returns what
 * to show. After that, only the parts of the page that read a changed signal update.
 */
export function component<P extends object = {}>(setup: (props: Props<P>) => Renderable): Component<P> {
  return (input) => {
    const scope = new ComponentScope(requireScope('A component'))
    const outer = enterScope(scope)
    // What setup reads must not make the parent render again.
    const reader = pauseTracking()
    try {
      const content = setup(createProps(input))
      scope.ready()
      return content
    } catch (error) {
      scope.dispose()
      throw error
    } finally {
      resumeTracking(reader)
      leaveScope(outer)
    }
  }
}

/**
 * Runs `callback` once the component is in the page: to focus a field or measure something.
 * `onCleanup` works inside it.
 */
export function onMount(callback: () => void): void {
  let scope: Scope | undefined = requireScope('onMount()')
  while (scope && !(scope instanceof ComponentScope)) scope = scope.parent
  if (!scope) throw new Error('[dawnwing] onMount() only works inside a component.')

  scope.schedule(callback)
}
