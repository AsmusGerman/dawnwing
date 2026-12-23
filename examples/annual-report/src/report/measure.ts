import { onCleanup, signal, type ReadonlySignal } from 'dawnwing'

/** The width of an element, for a drawing that fills it: `<div ref={width.of}>`. */
export function elementWidth(first: number): { of: (element: Element) => void; get: ReadonlySignal<number>['get'] } {
  const width = signal(first)
  const observer = new ResizeObserver(([entry]) => width.set(Math.round(entry!.contentRect.width)))
  onCleanup(() => observer.disconnect())
  return { of: (element) => observer.observe(element), get: () => width.get() }
}

/** Round numbers for an axis that covers `from` to `to`, such as 0, 500, 1000. */
export function ticksFor(from: number, to: number, count = 4): number[] {
  const rough = (to - from) / count || 1
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((it) => it * power).find((it) => it >= rough)!
  const ticks: number[] = []
  for (let tick = Math.floor(from / step) * step; tick < to + step; tick += step) ticks.push(tick)
  return ticks
}

/** A bar that is round at the end where the value is, and straight where it starts. */
export function barPath(x: number, from: number, to: number, width: number): string {
  const height = Math.abs(from - to)
  if (height < 0.5) return ''
  const radius = Math.min(4, height, width / 2)
  const turn = to < from ? radius : -radius
  return `M${x} ${from}V${to + turn}Q${x} ${to} ${x + radius} ${to}H${x + width - radius}Q${x + width} ${to} ${x + width} ${to + turn}V${from}Z`
}
