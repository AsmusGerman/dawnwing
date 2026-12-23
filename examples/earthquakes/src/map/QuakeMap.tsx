import { component, each, effect, inject, onCleanup, selector } from 'dawnwing'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { addBackground } from './background'
import { depthOf, sayMagnitude, type Quake } from '../quakes/quakes.model'
import { StoreContext } from '../quakes/quakes.store'
import styles from './QuakeMap.css?scoped'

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
      color: isSelected.get() ? '#ffffff' : '#13293a',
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

/** Leaflet reads text as HTML. An element with text is always only text. */
function textNode(text: string): HTMLElement {
  const element = document.createElement('span')
  element.textContent = text
  return element
}
