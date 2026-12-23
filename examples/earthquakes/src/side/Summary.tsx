import { component, computed, each, inject, when } from 'dawnwing'
import { sayMagnitude, type Quake } from '../quakes/quakes.model'
import { StoreContext } from '../quakes/quakes.store'
import styles from './Summary.css?scoped'

/** All of them in short: the strongest, and where most of them were. */
export const Summary = component(() => {
  const store = inject(StoreContext)
  const strongest = when(() =>
    store.shown.get().reduce<Quake | undefined>((best, it) => (!best || it.magnitude > best.magnitude ? it : best), undefined),
  )
  const regions = computed(() => {
    const counts = new Map<string, number>()
    for (const { region } of store.shown.get()) counts.set(region, (counts.get(region) ?? 0) + 1)
    return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 5)
  })
  /** If all have only one, there is nothing to compare. */
  const top = each(() => (regions.get()[0]?.count === 1 ? [] : regions.get()), ({ name }) => name)
  const count = () => store.shown.get().length

  return (
    <section class={styles}>
      <strongest.yes>
        {(quake) => (
          <h2>
            {count() === 1 ? 'One earthquake: ' : `${count().toLocaleString('en')} earthquakes. The strongest was `}
            <button type="button" onClick={() => store.select(quake.get())}>
              {sayMagnitude(quake.get().magnitude)}, {quake.get().place}
            </button>
            .
          </h2>
        )}
      </strongest.yes>
      <ul aria-label="Where most of them were">
        <top.items>
          {(region) => (
            <li>
              <span>{region.get().name}</span>
              <span class="bar" style={{ '--share': region.get().count / regions.get()[0]!.count }}>
                {region.get().count}
              </span>
            </li>
          )}
        </top.items>
      </ul>
    </section>
  )
})
