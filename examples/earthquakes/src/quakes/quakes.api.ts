import type { Feed, Quake } from './quakes.model'

/** The parts of a GeoJSON feed that we use. */
interface FeedAnswer {
  features: {
    id: string
    properties: {
      mag: number | null
      place: string | null
      time: number
      type: string
      felt: number | null
      alert: string | null
      tsunami: number
      status: string
      url: string
    }
    geometry: { coordinates: [longitude: number, latitude: number, depth: number | null] }
  }[]
}

/** Loads one of the feeds, newest first. USGS writes them again every minute. */
export async function fetchQuakes({ period, level }: Feed, { signal }: { signal: AbortSignal }): Promise<Quake[]> {
  const url = `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/${level}_${period}.geojson`
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`USGS answered with an error (${response.status}).`)
  const { features }: FeedAnswer = await response.json()
  return features
    .flatMap(({ id, properties, geometry }) => {
      // The feeds also have explosions in quarries, and events that are not measured yet.
      if (properties.type !== 'earthquake' || properties.mag === null) return []
      const [longitude, latitude, depth] = geometry.coordinates
      const place = properties.place ?? 'Unknown place'
      const quake: Quake = {
        id,
        magnitude: properties.mag,
        place,
        region: regionOf(place),
        time: new Date(properties.time),
        latitude,
        longitude,
        depth: depth ?? 0,
        felt: properties.felt ?? 0,
        alert: properties.alert ?? undefined,
        hasTsunamiInformation: properties.tsunami === 1,
        isReviewed: properties.status === 'reviewed',
        url: properties.url,
      }
      return [quake]
    })
    .sort((a, b) => b.time.getTime() - a.time.getTime())
}

/** `16 km NW of Pinnacles, CA` is in California, and `south of the Fiji Islands` is its own region. */
function regionOf(place: string): string {
  const region = place.slice(place.lastIndexOf(',') + 1).trim()
  return region === 'CA' ? 'California' : region
}
