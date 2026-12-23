import { component, inject, when } from 'dawnwing'
import { depthOf, sayMagnitude, strengthOf, timeAgo, type Quake } from '../quakes/quakes.model'
import { StoreContext } from '../quakes/quakes.store'
import styles from './Details.css?scoped'

const fullTime = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' })
const coordinate = (value: number, positive: string, negative: string) =>
  `${Math.abs(value).toFixed(2)}° ${value < 0 ? negative : positive}`

export const Details = component<{ quake: Quake }>(({ quake }) => {
  const store = inject(StoreContext)
  const felt = when(() => quake.get().felt)
  const alert = when(() => quake.get().alert)
  const water = when(() => quake.get().hasTsunamiInformation)

  return (
    <section class={styles} aria-label="The chosen earthquake">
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
