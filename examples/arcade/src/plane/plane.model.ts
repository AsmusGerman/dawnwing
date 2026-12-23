import type { Random } from '../shared/random'

/** The rules of Paper Plane. Sizes are in the units of a sky that is 640 high. */
export const SKY = 640
export const GROUND = 40
export const TOWER = 74
export const RADIUS = 13

const GRAVITY = 1500
const LIFT = 440
const FIRST_TOWER = 520

export interface Tower {
  /** Where its left side is. The plane flies to the right, from 0. */
  x: number
  /** The middle of the opening, and how high that is. */
  gap: number
  opening: number
  isPassed: boolean
}

export interface Flight {
  /** How far the plane has come. */
  x: number
  y: number
  /** Down is positive. */
  speed: number
  towers: Tower[]
  passed: number
  isOver: boolean
}

export function startFlight(): Flight {
  return { x: 0, y: SKY * 0.42, speed: -LIFT * 0.8, towers: [], passed: 0, isOver: false }
}

/** It gets harder for the first forty towers: faster, closer together and with smaller openings. */
const difficultyAt = (count: number) => Math.min(count / 40, 1)

const between = (from: number, to: number, part: number) => from + (to - from) * part

export const paceOf = ({ passed }: Flight) => between(175, 250, difficultyAt(passed))

export function flap(flight: Flight): void {
  if (!flight.isOver) flight.speed = -LIFT
}

/** Moves everything on by a moment. `view` is how far ahead towers have to be ready. */
export function stepFlight(flight: Flight, seconds: number, view: number, random: Random): void {
  flight.speed = Math.min(flight.speed + GRAVITY * seconds, 760)
  flight.y += flight.speed * seconds
  // The sky has an upper end, but it does not hurt.
  if (flight.y < RADIUS) {
    flight.y = RADIUS
    flight.speed = Math.max(flight.speed, 0)
  }
  if (flight.isOver) {
    flight.y = Math.min(flight.y, SKY - GROUND - RADIUS)
    return
  }

  flight.x += paceOf(flight) * seconds
  addTowers(flight, view, random)
  for (const tower of flight.towers) {
    if (!tower.isPassed && flight.x > tower.x + TOWER) {
      tower.isPassed = true
      flight.passed++
    }
  }
  if (flight.y > SKY - GROUND - RADIUS || flight.towers.some((tower) => touches(flight, tower))) flight.isOver = true
}

function addTowers(flight: Flight, view: number, random: Random): void {
  const { towers } = flight
  while (towers.length === 0 || towers.at(-1)!.x < flight.x + view) {
    const previous = towers.at(-1)
    const hardness = difficultyAt(flight.passed + towers.filter((it) => !it.isPassed).length)
    const opening = between(190, 142, hardness)
    const [low, high] = [opening / 2 + 50, SKY - GROUND - opening / 2 - 50]
    // Never so far from the one before that no one could get there in time.
    const reach = between(180, 110, hardness)
    const wanted = previous ? previous.gap + (random() * 2 - 1) * reach : SKY * 0.42
    towers.push({
      x: previous ? previous.x + between(280, 245, hardness) : FIRST_TOWER,
      gap: Math.min(Math.max(wanted, low), high),
      opening,
      isPassed: false,
    })
  }
  // One that is far behind is of no use any more.
  while (towers[0]!.x < flight.x - 500) towers.shift()
}

function touches({ x, y }: Flight, { x: left, gap, opening }: Tower): boolean {
  const nearestX = Math.min(Math.max(x, left), left + TOWER)
  const away = x - nearestX
  if (Math.abs(away) > RADIUS) return false
  const reach = Math.sqrt(RADIUS ** 2 - away ** 2)
  return y - reach < gap - opening / 2 || y + reach > gap + opening / 2
}
