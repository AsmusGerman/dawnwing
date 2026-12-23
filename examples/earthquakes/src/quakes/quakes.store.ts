import { computed, createContext, effect, resource, signal } from 'dawnwing'
import { createClock } from '../shared/clock'
import { fetchQuakes } from './quakes.api'
import type { Feed, Quake } from './quakes.model'

/** USGS writes its feeds again every minute, so asking more often tells us nothing new. */
const CHECK_EVERY = 60_000
const TRY_AGAIN_AFTER = 20_000

export type Store = ReturnType<typeof createStore>

export const StoreContext = createContext<Store>('earthquakes')

/** The earthquakes, always up to date, and what the person wants to see of them. */
export function createStore() {
  const feed = signal<Feed>({ period: 'day', level: '2.5' })
  const search = signal('')
  const selectedId = signal<string | undefined>(undefined)
  const arrivals = signal<ReadonlySet<string>>(new Set())
  const checkedAt = signal<number | undefined>(undefined)
  let known: { feed: Feed; ids: Set<string> } | undefined

  const answer = resource(
    () => feed.get(),
    async (wanted, options) => {
      try {
        const quakes = await fetchQuakes(wanted, options)
        const isSameFeed = known?.feed === wanted
        arrivals.set(new Set(isSameFeed ? quakes.filter(({ id }) => !known!.ids.has(id)).map(({ id }) => id) : []))
        known = { feed: wanted, ids: new Set(quakes.map(({ id }) => id)) }
        checkedAt.set(Date.now())
        nextCheck.set(Date.now() + CHECK_EVERY)
        return quakes
      } catch (error) {
        if (!options.signal.aborted) nextCheck.set(Date.now() + TRY_AGAIN_AFTER)
        throw error
      }
    },
  )

  const clock = createClock()
  const isPaused = signal(false)
  const nextCheck = signal(Date.now() + CHECK_EVERY)

  // Nobody looks at a hidden page. When it is shown again, the time has passed and we check at once.
  effect(() => {
    if (isPaused.get() || clock.isHidden.get() || clock.now.get() < nextCheck.get()) return
    checkNow()
  })

  function checkNow(): void {
    nextCheck.set(Date.now() + CHECK_EVERY)
    answer.refetch()
  }

  const shown = computed(() => {
    const words = search.get().trim().toLowerCase()
    const all = answer.latest() ?? []
    return words ? all.filter(({ place }) => place.toLowerCase().includes(words)) : all
  })

  return {
    answer,
    feed,
    search,
    /** Newest first. */
    shown,
    selected: computed(() => shown.get().find(({ id }) => id === selectedId.get())),
    select: (quake: Quake | undefined) => selectedId.set(quake?.id),
    /** The ones that were not there at the check before. */
    arrivals,
    checkedAt,
    checkNow,
    isPaused,
    secondsLeft: computed(() => Math.max(0, Math.ceil((nextCheck.get() - clock.now.get()) / 1000))),
    now: clock.now,
  }
}
