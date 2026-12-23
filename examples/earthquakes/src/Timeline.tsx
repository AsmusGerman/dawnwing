import { component, computed, css, each, inject, onCleanup, signal, when } from 'dawnwing'
import { DEPTHS, depthOf, PERIODS, sayMagnitude, type Quake } from './quakes'
import { StoreContext } from './store'

const styles = css`
  :scope {
    position: relative;
    padding: 0.6rem 1rem 0.5rem;
    background: #0d1f2c;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    gap: 0.1rem 1.25rem;
    align-items: baseline;
    font-size: 0.8125rem;
    color: #9fb4c2;
  }
  h2 {
    margin: 0;
    font-size: 0.875rem;
    font-weight: 650;
    color: #e6eef3;
  }
  .depths {
    display: flex;
    flex-wrap: wrap;
    gap: 0 1rem;
    margin: 0 0 0 auto;
    padding: 0;
    list-style: none;
  }
  .depths li::before {
    content: '';
    display: inline-block;
    width: 10px;
    height: 10px;
    margin-right: 0.4rem;
    border-radius: 50%;
    background: var(--color);
  }
  svg {
    display: block;
    width: 100%;
    cursor: pointer;
    outline: none;
  }
  svg:focus-visible {
    outline: 2px solid #ffd0a3;
    outline-offset: 2px;
  }
  text {
    fill: #9fb4c2;
    font-size: 11px;
  }
  .rest {
    stroke: #3c5a6e;
  }
  .spikes {
    fill: none;
    stroke-width: 1.5;
  }
  .chosen {
    stroke: white;
    stroke-width: 3;
  }
  .tip {
    position: absolute;
    bottom: calc(100% - 1.4rem);
    z-index: 1000;
    max-width: 17rem;
    transform: translateX(-50%);
    padding: 0.45rem 0.7rem;
    border-radius: 6px;
    background: #e6eef3;
    color: #13293a;
    font-size: 0.8125rem;
    pointer-events: none;
  }
`

const HEIGHT = 92
const MIDDLE = 38
const SIDE = 16

const clock = new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit', hour12: false })
const date = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' })

/** All earthquakes in time, like the line that a seismograph draws: the stronger, the higher. */
export const Timeline = component(() => {
  const store = inject(StoreContext)
  const width = signal(1000)
  const pointed = signal<Quake | undefined>(undefined)

  // Moves with the time, but not every second: nothing would be seen to move.
  const end = computed(() => Math.ceil(store.now.get() / 60_000) * 60_000)
  const length = () => PERIODS.find(({ id }) => id === store.feed.get().period)!.hours * 3_600_000
  const xOf = (time: number) => Math.max(0, (1 - (end.get() - time) / length()) * width.get())
  const spike = (quake: Quake) => {
    const x = xOf(quake.time.getTime()).toFixed(1)
    // A strong one has to stand out, as it does on a seismograph.
    const size = 2 + (Math.max(0, quake.magnitude) / 9) ** 2 * (MIDDLE - 4)
    return `M${x} ${(MIDDLE - size).toFixed(1)}V${(MIDDLE + size).toFixed(1)}`
  }

  // One path per color, because thousands of elements would be slow.
  const lines = each(
    () => DEPTHS.map((depth) => ({ depth, path: store.shown.get().filter((it) => depthOf(it) === depth).map(spike).join('') })),
    ({ depth }) => depth.name,
  )
  const ticks = each(
    () => {
      const count = Math.max(2, Math.min(8, Math.floor(width.get() / 110)))
      const isShort = length() <= 24 * 3_600_000
      return Array.from({ length: count }, (_, index) => {
        const time = end.get() - length() * (1 - (index + 0.5) / count)
        return { x: xOf(time), label: (isShort ? clock : date).format(time) }
      })
    },
    (_, index) => index, // doctor-ignore index-as-key: each position on the axis keeps its label
  )
  const marked = when(() => pointed.get() ?? store.selected.get())
  const tip = when(() => pointed.get())

  function nearest(x: number): Quake | undefined {
    let best: Quake | undefined
    let distance = 24
    for (const quake of store.shown.get()) {
      const away = Math.abs(xOf(quake.time.getTime()) - x)
      // Of several at the same place, the strongest is the one that you see.
      if (away < distance - 1 || (best && away < distance + 2 && quake.magnitude > best.magnitude)) {
        best = quake
        distance = Math.min(distance, away)
      }
    }
    return best
  }

  function onKeyDown(event: KeyboardEvent): void {
    const all = store.shown.get()
    const current = all.findIndex(({ id }) => id === (pointed.get() ?? store.selected.get())?.id)
    // Newest first, so to the left is further in the list.
    const next = { ArrowLeft: current + 1, ArrowRight: current - 1, Home: all.length - 1, End: 0 }[event.key]
    if (next !== undefined) pointed.set(all[Math.min(Math.max(next, 0), all.length - 1)])
    else if (event.key === 'Enter') store.select(pointed.get())
    else if (event.key === 'Escape') pointed.set(undefined)
    else return
    event.preventDefault()
  }

  const observer = new ResizeObserver(([entry]) => width.set(entry!.contentRect.width))
  onCleanup(() => observer.disconnect())

  return (
    <section class={styles}>
      <header>
        <h2>When they happened</h2>
        <span>The higher the line, the stronger</span>
        <ul class="depths" aria-label="Colors">
          {DEPTHS.map(({ name, range, color }) => (
            <li style={{ '--color': color }}>
              {name}, {range}
            </li>
          ))}
        </ul>
      </header>
      <svg
        height={HEIGHT}
        role="img"
        tabindex="0"
        aria-label="Earthquakes in time. Use the arrow keys to go through them, and Enter to choose one."
        ref={(element: Element) => observer.observe(element)}
        onMousemove={(event) => pointed.set(nearest(event.offsetX))}
        onMouseleave={() => pointed.set(undefined)}
        onClick={() => store.select(pointed.get())}
        onKeydown={onKeyDown}
        onBlur={() => pointed.set(undefined)}
      >
        <line class="rest" x1="0" x2={width.get()} y1={MIDDLE} y2={MIDDLE} />
        <lines.items>
          {(line) => <path class="spikes" d={line.get().path} stroke={line.get().depth.color} />}
        </lines.items>
        <marked.yes>{(quake) => <path class="chosen" d={spike(quake.get())} />}</marked.yes>
        <ticks.items>
          {(tick) => (
            <text x={tick.get().x} y={HEIGHT - 4} text-anchor="middle">
              {tick.get().label}
            </text>
          )}
        </ticks.items>
      </svg>
      <tip.yes>
        {(quake) => (
          <div
            class="tip"
            role="status"
            style={{ left: `clamp(9rem, ${SIDE + xOf(quake.get().time.getTime())}px, calc(100% - 9rem))` }}
          >
            <b>{sayMagnitude(quake.get().magnitude)}</b> {quake.get().place}
          </div>
        )}
      </tip.yes>
    </section>
  )
})
