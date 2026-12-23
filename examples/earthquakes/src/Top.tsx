import { component, inject, when } from 'dawnwing'
import { LEVELS, PERIODS, type Level, type Period } from './quakes/quakes.model'
import { StoreContext } from './quakes/quakes.store'
import styles from './Top.css?scoped'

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
