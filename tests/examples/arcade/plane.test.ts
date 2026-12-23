import { expect, test } from 'vitest'
import { flap, GROUND, RADIUS, SKY, startFlight, stepFlight, type Flight } from '../../../examples/arcade/src/plane/plane.model'
import { createRandom } from '../../../examples/arcade/src/shared/random'
import { createSteps } from '../../../examples/arcade/src/shared/steps'

const STEP = 1 / 120
const VIEW = 900

/** Rises whenever the plane is about to sink below the lower edge of the next opening. */
function flyWell(flight: Flight, seed: number, towers: number): void {
  const random = createRandom(seed)
  let rested = 0
  for (let i = 0; i < 120 * 600 && !flight.isOver && flight.passed < towers; i++) {
    const next = flight.towers.find((tower) => tower.x + 74 + RADIUS > flight.x)
    const low = next ? next.gap + next.opening / 2 - RADIUS - 12 : SKY / 2
    // Nobody taps faster than about eight times in a second.
    if (++rested > 15 && flight.y + flight.speed * STEP > low) {
      flap(flight)
      rested = 0
    }
    stepFlight(flight, STEP, VIEW, random)
  }
}

test.each(Array.from({ length: 40 }, (_, i) => i))('every opening can be reached, also when it is hard (city %i)', (seed) => {
  const flight = startFlight()
  flyWell(flight, seed, 80)
  expect(flight.passed).toBe(80)
})

test('without help, the plane lands on the ground and stays there', () => {
  const flight = startFlight()
  const random = createRandom(1)
  for (let i = 0; i < 600; i++) stepFlight(flight, STEP, VIEW, random)
  expect(flight.isOver).toBe(true)
  expect(flight.y).toBe(SKY - GROUND - RADIUS)
  flap(flight)
  expect(flight.speed).toBeGreaterThanOrEqual(0)
})

test('the upper end of the sky does not hurt, but a tower does', () => {
  const flight = startFlight()
  const random = createRandom(1)
  for (let i = 0; i < 240; i++) {
    flap(flight)
    stepFlight(flight, STEP, VIEW, random)
  }
  expect(flight).toMatchObject({ isOver: false, y: RADIUS })
  for (let i = 0; i < 480; i++) {
    flap(flight)
    stepFlight(flight, STEP, VIEW, random)
  }
  expect(flight).toMatchObject({ isOver: true, passed: 0 })
})

test('towers that are far behind are forgotten', () => {
  const flight = startFlight()
  flyWell(flight, 3, 60)
  expect(flight.towers.length).toBeLessThan(10)
})

test('a slow and a fast screen take the same steps', () => {
  const count = (pictures: number) => {
    let steps = 0
    const advance = createSteps(() => steps++, 1 / 120)
    for (let i = 0; i < pictures; i++) advance(1 / pictures)
    return steps
  }
  expect(Math.abs(count(30) - count(144))).toBeLessThanOrEqual(1)
  // After a break in another tab, the game goes on where it was.
  let steps = 0
  createSteps(() => steps++, 1 / 120)(60)
  expect(steps).toBeLessThan(13)
})
