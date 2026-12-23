import { component, computed, css, each, inject, selector, signal, when } from 'dawnwing'
import { depthOf, sayMagnitude, strengthOf, timeAgo, type Quake } from './quakes'
import { StoreContext } from './store'

/** One earthquake in detail, or if none is chosen, all of them in short. Below it, the list. */
export const Side = component(() => {
  const store = inject(StoreContext)
  const chosen = when(() => store.selected.get())
  return (
    <>
      <chosen.yes>{(quake) => <Details quake={quake} />}</chosen.yes>
      <chosen.no>
        <Summary />
      </chosen.no>
      <List />
    </>
  )
})

const summaryStyles = css`
  :scope {
    padding: 1.1rem 1.25rem;
    border-bottom: 1px solid #294457;
  }
  h2 {
    margin: 0 0 0.9rem;
    font-size: 1.1875rem;
    font-weight: 650;
    line-height: 1.35;
    text-wrap: balance;
  }
  h2 button {
    display: inline;
    border: 0;
    padding: 0;
    background: none;
    color: #ffd0a3;
    font: inherit;
    text-align: left;
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 0.2em;
    cursor: pointer;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 0.8125rem;
  }
  li {
    display: grid;
    grid-template-columns: 8.5rem 1fr;
    gap: 0.5rem;
    align-items: center;
    padding: 0.18rem 0;
  }
  li span:first-child {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .bar {
    display: flex;
    align-items: center;
    gap: 0.45rem;
  }
  .bar::before {
    content: '';
    width: calc((100% - 2.2rem) * var(--share));
    min-width: 2px;
    height: 12px;
    border-radius: 0 4px 4px 0;
    background: #6aabf1;
  }
`

const Summary = component(() => {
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
    <section class={summaryStyles}>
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

const detailStyles = css`
  :scope {
    position: relative;
    padding: 1.1rem 1.25rem;
    border-bottom: 1px solid #294457;
  }
  .magnitude {
    display: flex;
    align-items: baseline;
    gap: 0.6rem;
    margin: 0;
    color: #cfdde6;
  }
  .magnitude strong {
    font-size: 3rem;
    font-weight: 700;
    line-height: 1;
    letter-spacing: -0.03em;
    color: white;
  }
  h2 {
    margin: 0.6rem 0 0.9rem;
    padding-right: 2rem;
    font-size: 1.125rem;
    font-weight: 650;
    line-height: 1.35;
  }
  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.3rem 1rem;
    margin: 0 0 0.9rem;
    font-size: 0.875rem;
  }
  dt {
    color: #9fb4c2;
  }
  dd {
    margin: 0;
  }
  .water {
    margin: 0 0 0.9rem;
    padding: 0.6rem 0.8rem;
    border-radius: 6px;
    background: #23405a;
    font-size: 0.875rem;
    line-height: 1.45;
  }
  a {
    color: #ffd0a3;
    text-underline-offset: 0.2em;
  }
  .close {
    position: absolute;
    top: 0.75rem;
    right: 0.75rem;
    border: 1px solid #3c5a6e;
    border-radius: 6px;
    padding: 0.3rem 0.65rem;
    background: none;
    color: inherit;
    font: inherit;
    font-size: 0.8125rem;
    cursor: pointer;
  }
  .close:hover {
    background: #23405a;
  }
`

const fullTime = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' })
const coordinate = (value: number, positive: string, negative: string) =>
  `${Math.abs(value).toFixed(2)}° ${value < 0 ? negative : positive}`

const Details = component<{ quake: Quake }>(({ quake }) => {
  const store = inject(StoreContext)
  const felt = when(() => quake.get().felt)
  const alert = when(() => quake.get().alert)
  const water = when(() => quake.get().hasTsunamiInformation)

  return (
    <section class={detailStyles} aria-label="The chosen earthquake">
      <button type="button" class="close" onClick={() => store.select(undefined)}>
        Close
      </button>
      <p class="magnitude">
        <strong>{sayMagnitude(quake.get().magnitude)}</strong> {strengthOf(quake.get())}
      </p>
      <h2>{quake.get().place}</h2>
      <dl>
        <dt>When</dt>
        <dd>
          {fullTime.format(quake.get().time)}, {timeAgo(quake.get().time, store.now.get())}
        </dd>
        <dt>Depth</dt>
        <dd>
          {Math.round(quake.get().depth)} km, {depthOf(quake.get()).name.toLowerCase()}
        </dd>
        <dt>Position</dt>
        <dd>
          {coordinate(quake.get().latitude, 'N', 'S')}, {coordinate(quake.get().longitude, 'E', 'W')}
        </dd>
        <felt.yes>
          {(people) => [
            <dt>Felt by</dt>,
            <dd>{people.get() === 1 ? '1 person who' : `${people.get().toLocaleString('en')} people who`} reported it</dd>,
          ]}
        </felt.yes>
        <alert.yes>{(color) => [<dt>Expected impact</dt>, <dd>{IMPACT[color.get()] ?? color.get()}</dd>]}</alert.yes>
        <dt>Checked</dt>
        <dd>{quake.get().isReviewed ? 'By a seismologist' : 'Automatic, may still change'}</dd>
      </dl>
      <water.yes>
        <p class="water">
          It was strong enough, and close enough to the sea, to check for a tsunami. That does not mean there was one:{' '}
          <a href="https://www.tsunami.gov" target="_blank" rel="noreferrer">
            see tsunami.gov
          </a>
          .
        </p>
      </water.yes>
      <a href={quake.get().url} target="_blank" rel="noreferrer">
        Everything that USGS knows about it
      </a>
    </section>
  )
})

/** The levels of the USGS system PAGER. */
const IMPACT: Record<string, string> = {
  green: 'Green, little or none',
  yellow: 'Yellow, some damage possible',
  orange: 'Orange, significant damage likely',
  red: 'Red, severe damage likely',
}

const listStyles = css`
  :scope {
    padding: 0.75rem 0 1rem;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0 1.25rem 0.4rem;
    font-size: 0.8125rem;
    color: #9fb4c2;
  }
  select {
    border: 1px solid #3c5a6e;
    border-radius: 6px;
    padding: 0.25rem 0.4rem;
    background: #0d1f2c;
    color: #e6eef3;
    font: inherit;
  }
  ol {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li button {
    display: grid;
    grid-template-columns: 2.6rem 1fr;
    gap: 0 0.6rem;
    width: 100%;
    border: 0;
    padding: 0.5rem 1.25rem;
    background: none;
    color: inherit;
    font: inherit;
    font-size: 0.875rem;
    line-height: 1.35;
    text-align: left;
    cursor: pointer;
  }
  li button:hover {
    background: #1b3548;
  }
  li button[aria-pressed='true'] {
    background: #23405a;
  }
  li b {
    grid-row: span 2;
    font-size: 1.125rem;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
  }
  li small {
    font-size: 0.8125rem;
    color: #9fb4c2;
  }
  li i {
    display: inline-block;
    width: 8px;
    height: 8px;
    margin-right: 0.4rem;
    border-radius: 50%;
    background: var(--color);
  }
  li em {
    margin-left: 0.4rem;
    border-radius: 4px;
    padding: 0.05rem 0.35rem;
    background: #ffd0a3;
    color: #13293a;
    font-size: 0.75rem;
    font-style: normal;
    font-weight: 650;
  }
  .more {
    margin: 0.75rem 1.25rem 0;
    border: 1px solid #3c5a6e;
    border-radius: 6px;
    padding: 0.45rem 0.9rem;
    background: none;
    color: inherit;
    font: inherit;
    font-size: 0.875rem;
    cursor: pointer;
  }
  p {
    margin: 0;
    padding: 0.75rem 1.25rem;
    color: #cfdde6;
    line-height: 1.5;
  }
`

const PAGE = 50

const List = component(() => {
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
    <section class={listStyles}>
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
