import L from 'leaflet'
import { feature, mesh } from 'topojson-client'
import type { MultiPolygon, Position } from 'geojson'
import type { GeometryCollection, Topology } from 'topojson-specification'
import world from 'world-atlas/countries-110m.json'

/** Land and borders, or streets if someone wants them, and the controls of the map. */
export function addBackground(map: L.Map): void {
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
