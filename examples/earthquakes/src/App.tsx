import { component, css, provide } from 'dawnwing'
import { QuakeMap } from './map/QuakeMap'
import { Side } from './side/Side'
import { createStore, StoreContext } from './quakes/quakes.store'
import { Timeline } from './Timeline'
import { Top } from './Top'

const styles = css`
  :scope {
    display: grid;
    grid-template: auto minmax(0, 1fr) auto / minmax(0, 1fr) 22.5rem;
    height: 100dvh;
    background: #13293a;
    color: #e6eef3;
  }
  .top,
  .time {
    grid-column: 1 / -1;
  }
  .map {
    min-height: 0;
    /* Leaflet uses large numbers for its layers. They stay inside. */
    isolation: isolate;
  }
  .side {
    overflow: auto;
    border-left: 1px solid #294457;
  }
  .time {
    position: relative;
    border-top: 1px solid #294457;
  }
  @media (max-width: 56rem) {
    :scope {
      display: block;
      height: auto;
    }
    .map {
      height: 52dvh;
    }
    .side {
      overflow: visible;
      border: 0;
    }
  }
`

export const App = component(() => {
  provide(StoreContext, createStore())
  return (
    <main class={styles}>
      <div class="top">
        <Top />
      </div>
      <div class="map">
        <QuakeMap />
      </div>
      <div class="side">
        <Side />
      </div>
      <div class="time">
        <Timeline />
      </div>
    </main>
  )
})
