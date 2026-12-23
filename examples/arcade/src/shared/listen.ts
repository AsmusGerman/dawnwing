import { onCleanup } from 'dawnwing'

/** Listens to the whole page until the component goes away. */
export function onPage<Name extends keyof WindowEventMap>(name: Name, listener: (event: WindowEventMap[Name]) => void): void {
  addEventListener(name, listener)
  onCleanup(() => removeEventListener(name, listener))
}
