import { component, computed, each, inject, selector, signal, when } from 'dawnwing'
import { depthOf, sayMagnitude, timeAgo } from '../quakes/quakes.model'
import { StoreContext } from '../quakes/quakes.store'
import styles from './QuakeList.css?scoped'

const PAGE = 50

export const QuakeList = component(() => {
  const store = inject(StoreContext)
  const order = signal<'time' | 'magnitude'>('time')
  const limit = signal(PAGE)
  const sorted = computed(() => {
    const all = store.shown.get()
    return order.get() === 'time' ? all : all.toSorted((a, b) => b.magnitude - a.magnitude)
  })
  const quakes = each(() => sorted.get().slice(0, limit.get()), ({ id }) => id)
  const left = when(() => Math.max(0, sorted.get().length - limit.get()))
  const isSelected = selector(() => store.selected.get()?.id)
  // Rows say how long ago it was. They need the time only every quarter of a minute.
  const roughly = computed(() => Math.floor(store.now.get() / 15_000) * 15_000)
  const isSearching = when(() => store.search.get().trim() !== '')

  return (
    <section class={styles}>
      <header>
        <label for="order">Sorted by</label>
        <select id="order" onChange={(event) => order.set(event.currentTarget.value as 'time' | 'magnitude')}>
          <option value="time">Newest first</option>
          <option value="magnitude">Strongest first</option>
        </select>
      </header>
      <ol>
        <quakes.items>
          {(quake) => (
            <li>
              <button
                type="button"
                aria-pressed={isSelected(quake.get().id)}
                onClick={() => store.select(isSelected(quake.get().id) ? undefined : quake.get())}
              >
                <b>{sayMagnitude(quake.get().magnitude)}</b>
                <span>
                  {quake.get().place}
                  {store.arrivals.get().has(quake.get().id) ? <em>New</em> : null}
                </span>
                <small>
                  <i style={{ '--color': depthOf(quake.get()).color }} />
                  {timeAgo(quake.get().time, roughly.get())}, {Math.round(quake.get().depth)} km deep
                </small>
              </button>
            </li>
          )}
        </quakes.items>
      </ol>
      <quakes.empty>
        <p>
          <isSearching.yes>No earthquake has “{store.search.get().trim()}” in its place. Try a country or a state.</isSearching.yes>
          <isSearching.no>None in this time. Choose a longer period or a lower magnitude.</isSearching.no>
        </p>
      </quakes.empty>
      <left.yes>
        {(count) => (
          <button type="button" class="more" onClick={() => limit.set(limit.get() + PAGE)}>
            Show {Math.min(PAGE, count.get())} more of {count.get().toLocaleString('en')}
          </button>
        )}
      </left.yes>
    </section>
  )
})
