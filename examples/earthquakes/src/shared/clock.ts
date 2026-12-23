import { onCleanup, signal } from 'dawnwing'

/** The time, second by second, while the page is visible. */
export function createClock() {
  const now = signal(Date.now())
  const isHidden = signal(document.hidden)
  const timer = setInterval(() => now.set(Date.now()), 1000)
  const onChange = () => {
    isHidden.set(document.hidden)
    now.set(Date.now())
  }
  document.addEventListener('visibilitychange', onChange)
  onCleanup(() => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onChange)
  })
  return { now, isHidden }
}
