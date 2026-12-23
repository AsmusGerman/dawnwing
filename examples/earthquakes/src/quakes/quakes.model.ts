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
