import { onCleanup } from '../lifetime/scope'

/**
 * Returns a function that calls you at once, or if the mouse is down, after the click.
 *
 * Pressing a button first makes the person leave a field. A message that appears right then would
 * move the button away before the mouse is up, and the click would be lost.
 */
export function createPressWatcher(): (callback: () => void) => void {
  let active = true
  let waiting: (() => void)[] | undefined

  const onDown = () => {
    waiting ??= []
  }
  const onUp = () => {
    const callbacks = waiting ?? []
    waiting = undefined
    // The click comes right after this event.
    if (callbacks.length) setTimeout(() => active && callbacks.forEach((callback) => callback()))
  }
  // On the window and capturing, so that nothing on the page can hide them from us.
  addEventListener('mousedown', onDown, true)
  addEventListener('mouseup', onUp, true)
  onCleanup(() => {
    active = false
    waiting = undefined
    removeEventListener('mousedown', onDown, true)
    removeEventListener('mouseup', onUp, true)
  })
  return (callback) => {
    if (waiting) waiting.push(callback)
    else callback()
  }
}
