/** What the U.S. Geological Survey (USGS) publishes, and what we make of it. */

export interface Quake {
  id: string
  magnitude: number
  place: string
  /** What comes after the last comma of the place: `Alaska`, `Japan region`. */
  region: string
  time: Date
  latitude: number
  longitude: number
  /** In kilometers. */
  depth: number
  /** How many people reported that they felt it. */
  felt: number
  /** The expected impact, for larger ones: green, yellow, orange or red. */
  alert: string | undefined
  hasTsunamiInformation: boolean
  isReviewed: boolean
  url: string
}

export const PERIODS = [
  { id: 'hour', label: 'Past hour', hours: 1 },
  { id: 'day', label: 'Past day', hours: 24 },
  { id: 'week', label: 'Past 7 days', hours: 24 * 7 },
  { id: 'month', label: 'Past 30 days', hours: 24 * 30 },
] as const

export const LEVELS = [
  { id: 'all', label: 'All' },
  { id: '1.0', label: 'Magnitude 1 and up' },
  { id: '2.5', label: 'Magnitude 2.5 and up' },
  { id: '4.5', label: 'Magnitude 4.5 and up' },
  { id: 'significant', label: 'Significant ones' },
] as const

export type Period = (typeof PERIODS)[number]['id']
export type Level = (typeof LEVELS)[number]['id']

export interface Feed {
  period: Period
  level: Level
}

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

/** From light to dark: the ones close to the surface are felt most. */
export const DEPTHS = [
  { name: 'Shallow', range: 'less than 70 km', color: '#ffd0a3' },
  { name: 'Intermediate', range: '70 to 300 km', color: '#f98a45' },
  { name: 'Deep', range: 'more than 300 km', color: '#c05420' },
] as const

export type Depth = (typeof DEPTHS)[number]

export function depthOf({ depth }: Quake): Depth {
  return DEPTHS[depth < 70 ? 0 : depth < 300 ? 1 : 2]
}

/** The names that seismologists use. */
export function strengthOf({ magnitude }: Quake): string {
  if (magnitude < 3) return 'Micro'
  const names = ['Minor', 'Light', 'Moderate', 'Strong', 'Major', 'Great']
  return names[Math.min(Math.floor(magnitude) - 3, 5)]!
}

export const sayMagnitude = (magnitude: number) => magnitude.toFixed(1).replace('-', '−')

const inWords = new Intl.RelativeTimeFormat('en', { numeric: 'always', style: 'short' })

export function timeAgo(time: Date, now: number): string {
  const minutes = Math.round((now - time.getTime()) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return inWords.format(-minutes, 'minute')
  if (minutes < 48 * 60) return inWords.format(-Math.round(minutes / 60), 'hour')
  return inWords.format(-Math.round(minutes / 60 / 24), 'day')
}
