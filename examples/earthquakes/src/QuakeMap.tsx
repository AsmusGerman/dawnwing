import { component, css, each, effect, inject, onCleanup, selector } from 'dawnwing'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { feature, mesh } from 'topojson-client'
import type { MultiPolygon, Position } from 'geojson'
import type { GeometryCollection, Topology } from 'topojson-specification'
import world from 'world-atlas/countries-110m.json'
import { depthOf, sayMagnitude, type Quake } from './quakes'
import { StoreContext } from './store'

const SEA = '#13293a'

const styles = css`
  :scope,
  .map {
    height: 100%;
  }
  .leaflet-container {
    background: ${SEA};
    font: inherit;
  }
  .leaflet-bar a,
  .leaflet-control-layers {
    border: 0;
    background: #0d1f2c;
    color: #e6eef3;
  }
  .leaflet-bar a.leaflet-disabled {
    background: #0d1f2c;
    color: #5f7787;
  }
  .leaflet-control-layers {
    padding: 0.4rem 0.7rem;
    font-size: 0.8125rem;
  }
  .leaflet-container .leaflet-control-attribution {
    background: rgb(13 31 44 / 85%);
    font-size: 0.75rem;
    color: #9fb4c2;
  }
  .leaflet-container .leaflet-control-attribution a {
    color: #cfdde6;
  }
  .leaflet-tooltip {
    border: 0;
    background: #0d1f2c;
    color: #e6eef3;
    font-size: 0.8125rem;
  }
  .leaflet-tooltip::before {
    display: none;
  }
  .ripple {
    border: 2px solid #ffd0a3;
    border-radius: 50%;
    animation: ripple 1.6s ease-out 4 both;
  }
  @keyframes ripple {
    from {
      transform: scale(0.1);
      opacity: 1;
    }
    to {
      transform: scale(1);
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .ripple {
      animation: none;
    }
  }
`

/** The world from the Atlantic to the Atlantic, with the Pacific in the middle: most earthquakes are around it. */
const WEST_END = -30
const WHOLE_WORLD = L.latLngBounds([-56, WEST_END], [72, WEST_END + 360])

const placeOnMap = ({ latitude, longitude }: Quake) =>
  L.latLng(latitude, longitude < WEST_END ? longitude + 360 : longitude)

/** Each step of magnitude is ten times more movement. The circle grows by half, to keep all of them visible. */
const radiusOf = ({ magnitude }: Quake) => Math.max(2.2, 2.2 * 1.5 ** (magnitude - 1))

export const QuakeMap = component(() => {
  const store = inject(StoreContext)
  const isSelected = selector(() => store.selected.get()?.id)
  const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches

  // Leaflet needs an element, not a page, so we can set up everything here and place it later.
  const element = document.createElement('div')
  element.className = 'map'
  const map = L.map(element, {
    zoomControl: false,
    zoomSnap: 0.25,
    minZoom: 1,
    maxZoom: 12,
    // Drawing on a canvas keeps thousands of circles fast.
    renderer: L.canvas({ padding: 0.4 }),
  })
  // One frame later, because Leaflet may still have a drawing planned that it forgot to cancel.
  onCleanup(() => requestAnimationFrame(() => map.remove()))
  map.fitBounds(WHOLE_WORLD)
  addBackground(map)

  // Before the first touch, the whole world stays in view when the size changes.
  let isUntouched = true
  const events = 'mousedown touchstart keydown wheel'.split(' ')
  for (const name of events) element.addEventListener(name, () => (isUntouched = false), { passive: true })
  const observer = new ResizeObserver(() => {
    map.invalidateSize({ animate: false })
    if (isUntouched) map.fitBounds(WHOLE_WORLD, { animate: false })
    // Not earlier: with a limit but without a size, Leaflet moves the map to a wrong place.
    if (!map.options.maxBounds) map.setMaxBounds(WHOLE_WORLD.pad(0.35))
  })
  observer.observe(element)
  onCleanup(() => observer.disconnect())

  const quakes = each(
    // The strongest first, so that small circles are on top of large ones.
    () => store.shown.get().toSorted((a, b) => b.magnitude - a.magnitude),
    (quake) => quake.id,
  )
  const arrivals = each(
    () => store.shown.get().filter(({ id }) => store.arrivals.get().has(id)),
    (quake) => quake.id,
  )

  let lastId: string | undefined
  effect(() => {
    const quake = store.selected.get()
    // A new answer brings new objects. The map only moves when someone chooses another earthquake.
    if (quake && quake.id !== lastId) {
      isUntouched = false
      map.flyTo(placeOnMap(quake), Math.max(map.getZoom(), 5), { animate: !isCalm, duration: 1.2 })
    }
    lastId = quake?.id
  })

  return (
    <div class={styles} role="region" aria-label="Map of earthquakes. The list has the same ones as text.">
      {element}
      <quakes.items>{(quake) => <Circle map={map} quake={quake} isSelected={isSelected(quake.get().id)} />}</quakes.items>
      <arrivals.items>{(quake) => <Ripple map={map} quake={quake} />}</arrivals.items>
    </div>
  )
})

/**
 * An earthquake on the map. It adds nothing to the page itself, because Leaflet draws it. Being a
 * component, it comes and goes with its item, like any row of a list.
 */
const Circle = component<{ map: L.Map; quake: Quake; isSelected: boolean }>(({ map, quake, isSelected }) => {
  const store = inject(StoreContext)
  const circle = L.circleMarker(placeOnMap(quake.get())).addTo(map.get())
  onCleanup(() => circle.remove())
  circle.on('click', () => store.select(quake.get()))
  circle.bindTooltip(() => textNode(`${sayMagnitude(quake.get().magnitude)}, ${quake.get().place}`))

  // USGS often corrects an earthquake in the first hours.
  effect(() => {
    circle.setLatLng(placeOnMap(quake.get()))
    circle.setRadius(radiusOf(quake.get()))
  })
  effect(() => {
    circle.setStyle({
      fillColor: depthOf(quake.get()).color,
      fillOpacity: isSelected.get() ? 1 : 0.8,
      color: isSelected.get() ? '#ffffff' : SEA,
      weight: isSelected.get() ? 3 : 1,
    })
    if (isSelected.get()) circle.bringToFront()
  })
  return null
})

/** Draws attention to one that just happened. */
const Ripple = component<{ map: L.Map; quake: Quake }>(({ map, quake }) => {
  const size = 40 + radiusOf(quake.get()) * 5
  const icon = L.divIcon({ className: 'ripple', iconSize: [size, size] })
  const ripple = L.marker(placeOnMap(quake.get()), { icon, interactive: false, keyboard: false }).addTo(map.get())
  onCleanup(() => ripple.remove())
  return null
})

function addBackground(map: L.Map): void {
  const topology = world as unknown as Topology<{ countries: GeometryCollection; land: GeometryCollection }>
  const { countries, land } = topology.objects
  const borders = mesh(topology, countries, (a, b) => a !== b)
  const continents = feature(topology, land).features.map(({ geometry }) => withoutJumps(geometry as MultiPolygon))

  // Copies next to each other, because our world does not start where the data does.
  const copies = [-360, 0, 360].flatMap((shift) => {
    const options = {
      interactive: false,
      coordsToLatLng: ([longitude, latitude]: number[]) => L.latLng(latitude!, longitude! + shift),
    }
    return [
      L.geoJSON(continents, { ...options, style: { stroke: false, fillColor: '#294457', fillOpacity: 1 } }),
      L.geoJSON(borders, { ...options, style: { color: '#3c5a6e', weight: 0.75 } }),
    ]
  })
  // Below the circles, which are drawn in a pane of their own.
  map.createPane('background').style.zIndex = '250'
  const renderer = L.canvas({ pane: 'background', padding: 0.4 })
  for (const copy of copies) copy.eachLayer((layer) => Object.assign(layer.options, { pane: 'background', renderer }))
  const simple = L.layerGroup(copies, {
    attribution: '<a href="https://www.naturalearthdata.com">Natural Earth</a>',
  })
  const streets = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  })

  simple.addTo(map)
  L.control.layers({ Simple: simple, Streets: streets }, undefined, { collapsed: false, position: 'topright' }).addTo(map)
  L.control.zoom({ position: 'bottomright' }).addTo(map)
  map.attributionControl
    .setPrefix('<a href="https://leafletjs.com">Leaflet</a>')
    .addAttribution('Earthquakes: <a href="https://earthquake.usgs.gov">USGS</a>')
}

/**
 * Russia crosses the line where 180° east becomes 180° west. Its outline goes on past 180 here, or it
 * would be drawn all the way back across the map.
 */
function withoutJumps({ coordinates }: MultiPolygon): MultiPolygon {
  const follow = (ring: Position[]): Position[] => {
    let shift = 0
    return ring.map(([longitude, latitude], index) => {
      const step = index === 0 ? 0 : longitude! - ring[index - 1]![0]!
      if (Math.abs(step) > 180) shift -= Math.sign(step) * 360
      return [longitude! + shift, latitude!]
    })
  }
  return { type: 'MultiPolygon', coordinates: coordinates.map((polygon) => polygon.map(follow)) }
}

/** Leaflet reads text as HTML. An element with text is always only text. */
function textNode(text: string): HTMLElement {
  const element = document.createElement('span')
  element.textContent = text
  return element
}
