import { component, css, inject, when } from 'dawnwing'
import { LEVELS, PERIODS, type Level, type Period } from './quakes'
import { StoreContext } from './store'

const styles = css`
  :scope {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.6rem 1rem;
    padding: 0.75rem 1rem;
    background: #0d1f2c;
  }
  h1 {
    margin: 0 0.5rem 0 0;
    font-size: 1.125rem;
    font-weight: 700;
  }
  select,
  input,
  button {
    border: 1px solid #3c5a6e;
    border-radius: 6px;
    padding: 0.4rem 0.65rem;
    background: #13293a;
    color: #e6eef3;
    font: inherit;
    font-size: 0.875rem;
  }
  input {
    width: 11rem;
  }
  input::placeholder {
    color: #9fb4c2;
  }
  button {
    cursor: pointer;
  }
  button:hover {
    background: #23405a;
  }
  .live {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin-left: auto;
    font-size: 0.875rem;
    font-variant-numeric: tabular-nums;
    color: #cfdde6;
  }
  .problem {
    flex-basis: 100%;
    margin: 0;
    padding: 0.55rem 0.85rem;
    border-radius: 6px;
    background: #5a2a22;
    color: #ffe9df;
    font-size: 0.875rem;
  }
  .hidden {
    position: absolute;
    clip-path: inset(50%);
    width: 1px;
    height: 1px;
    overflow: hidden;
    white-space: nowrap;
  }
`

const clock = new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit', hour12: false })

export const Top = component(() => {
  const store = inject(StoreContext)
  const { answer, feed, isPaused, secondsLeft, checkedAt } = store
  const live = when(() => !isPaused.get())
  const before = when(() => checkedAt.get())

  /** A month of the smallest ones is more than ten thousand: too many to read, and to load each minute. */
  const isTooMuch = (level: string, period: string) => period === 'month' && (level === 'all' || level === '1.0')

  function setPeriod(period: Period): void {
    const { level } = feed.get()
    feed.set({ period, level: isTooMuch(level, period) ? '2.5' : level })
  }

  return (
    <header class={styles}>
      <h1>Earthquakes</h1>
      <select aria-label="Period" onChange={(event) => setPeriod(event.currentTarget.value as Period)}>
        {PERIODS.map(({ id, label }) => (
          <option value={id} selected={feed.get().period === id}>
            {label}
          </option>
        ))}
      </select>
      <select
        aria-label="Strength"
        onChange={(event) => feed.set({ ...feed.get(), level: event.currentTarget.value as Level })}
      >
        {LEVELS.map(({ id, label }) => (
          <option value={id} selected={feed.get().level === id} disabled={isTooMuch(id, feed.get().period)}>
            {label}
          </option>
        ))}
      </select>
      <input
        type="search"
        aria-label="Search a place"
        placeholder="Search a place"
        value={store.search.get()}
        onInput={(event) => store.search.set(event.currentTarget.value)}
      />

      <div class="live">
        <answer.loading>Loading…</answer.loading>
        <answer.refreshing>Checking…</answer.refreshing>
        <answer.data>
          <span>
            <live.yes>Live, next check in {secondsLeft.get()} s</live.yes>
            <live.no>Paused</live.no>
          </span>
        </answer.data>
        <button type="button" onClick={store.checkNow}>
          Check now
        </button>
        <button type="button" onClick={() => isPaused.set(!isPaused.get())}>
          {isPaused.get() ? 'Continue' : 'Pause'}
        </button>
      </div>

      <answer.error>
        {(error) => (
          <p class="problem" role="alert">
            {sayProblem(error.get())}{' '}
            <before.yes>{(time) => `You see what we knew at ${clock.format(time.get())}. `}</before.yes>
            <live.yes>Next try in {secondsLeft.get()} s.</live.yes>
          </p>
        )}
      </answer.error>
      <p class="hidden" role="status">
        {sayArrivals(store.arrivals.get().size)}
      </p>
    </header>
  )
})

/** `fetch` throws a TypeError when there is no connection, with words that help nobody. */
function sayProblem(error: Error): string {
  return error instanceof TypeError ? 'We could not reach USGS. Check your connection.' : error.message
}

function sayArrivals(count: number): string {
  if (count === 0) return ''
  return count === 1 ? 'One new earthquake' : `${count} new earthquakes`
}
