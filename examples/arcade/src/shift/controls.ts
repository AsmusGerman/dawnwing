import { onCleanup } from 'dawnwing'
import { onPage } from '../shared/listen'
import type { Controls } from './world.model'

type Action = 'forward' | 'back' | 'left' | 'right' | 'turn left' | 'turn right' | 'fire'

/** By where a key is, so that it also works on keyboards with other letters there. */
const KEYS: Record<string, Action> = {
  KeyW: 'forward',
  ArrowUp: 'forward',
  KeyS: 'back',
  ArrowDown: 'back',
  KeyA: 'left',
  KeyD: 'right',
  ArrowLeft: 'turn left',
  KeyQ: 'turn left',
  ArrowRight: 'turn right',
  KeyE: 'turn right',
  Space: 'fire',
}

export type Held = ReturnType<typeof createHeld>

/** What someone holds down now, with the keyboard, the mouse or the buttons on the screen. */
export function createHeld(isPlaying: () => boolean) {
  const held = new Set<Action>()
  onPage('keydown', (event) => {
    const action = KEYS[event.code]
    if (!action || !isPlaying() || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    held.add(action)
  })
  onPage('keyup', (event) => {
    const action = KEYS[event.code]
    if (action) held.delete(action)
  })
  // Nobody tells us about keys that are let go in another window.
  onPage('blur', () => held.clear())

  const either = (plus: Action, minus: Action) => Number(held.has(plus)) - Number(held.has(minus))
  return {
    press: (action: Action) => held.add(action),
    release: (action: Action) => held.delete(action),
    clear: () => held.clear(),
    read: (): Controls => ({
      forward: either('forward', 'back'),
      sideways: either('right', 'left'),
      turn: either('turn right', 'turn left'),
      isFiring: held.has('fire'),
    }),
  }
}

/** While the mouse is captured, moving it turns you. The browser gives it back on escape. */
export function captureMouse(element: HTMLElement, turn: (angle: number) => void, onLost: () => void) {
  const isCaptured = () => document.pointerLockElement === element
  let wasCaptured = false
  const change = () => {
    if (wasCaptured && !isCaptured()) onLost()
    wasCaptured = isCaptured()
  }
  document.addEventListener('pointerlockchange', change)
  onPage('mousemove', (event) => {
    if (isCaptured()) turn(event.movementX * 0.0026)
  })
  onCleanup(() => {
    document.removeEventListener('pointerlockchange', change)
    if (isCaptured()) document.exitPointerLock()
  })
  return {
    isCaptured,
    async capture() {
      if (isCaptured() || matchMedia('(pointer: coarse)').matches) return
      try {
        await element.requestPointerLock()
      } catch {
        // Not every browser allows it, and none right after escape. The keys work without it.
      }
    },
    release() {
      if (isCaptured()) document.exitPointerLock()
    },
  }
}
