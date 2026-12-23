import { describe, expect, test } from 'vitest'
import { LEVELS } from '../../../examples/arcade/src/shift/level.model'
import {
  canSee,
  enterLevel,
  findTarget,
  measure,
  squareOf,
  stepWorld,
  type Controls,
  type Happening,
  type World,
} from '../../../examples/arcade/src/shift/world.model'

const STEP = 1 / 60
const STILL: Controls = { forward: 0, sideways: 0, turn: 0, isFiring: false }

function run(world: World, seconds: number, controls: Partial<Controls> = {}): Happening[] {
  const heard: Happening[] = []
  for (let time = 0; time < seconds; time += STEP) stepWorld(world, { ...STILL, ...controls }, STEP, (what) => heard.push(what))
  return heard
}

/** Nobody in the way, to try one thing at a time. */
function enterAlone(index = 0): World {
  const world = enterLevel(LEVELS[index]!)
  world.robots.length = 0
  return world
}

describe.each(LEVELS)('$name', (level) => {
  test('is closed all around, with a start', () => {
    for (let x = 0; x < level.width; x++) expect([level.wallAt(x, 0), level.wallAt(x, level.height - 1)]).not.toContain(undefined)
    for (let y = 0; y < level.height; y++) expect([level.wallAt(0, y), level.wallAt(level.width - 1, y)]).not.toContain(undefined)
    expect(level.start.x).toBeGreaterThan(0)
  })

  test('has a wall on both sides of each door', () => {
    for (const { x, y } of level.doors) {
      const isAcross = level.wallAt(x - 1, y) && level.wallAt(x + 1, y)
      const isAlong = level.wallAt(x, y - 1) && level.wallAt(x, y + 1)
      expect(Boolean(isAcross) !== Boolean(isAlong), `door at ${x}, ${y}`).toBe(true)
    }
  })

  test('has a key that can be reached without it, and a lift that cannot', () => {
    const lift = [...Array(level.width * level.height).keys()].find((at) => level.wallAt(at % level.width, Math.floor(at / level.width)) === 'X')!
    const atLift = [lift - 1, lift + 1, lift - level.width]
    const isLocked = (x: number, y: number) => level.doors.some((door) => door.isLocked && door.x === x && door.y === y)
    const key = level.items.find((item) => item.kind === 'key')!
    const before = measure(level, level.start, (x, y) => !isLocked(x, y))
    const after = measure(level, level.start, () => true)
    expect(before.has(Math.floor(key.y) * level.width + Math.floor(key.x))).toBe(true)
    expect(atLift.some((at) => before.has(at))).toBe(false)
    expect(atLift.some((at) => after.has(at))).toBe(true)
    for (const thing of [...level.robots, ...level.items]) {
      expect(after.has(Math.floor(thing.y) * level.width + Math.floor(thing.x))).toBe(true)
    }
  })

  test('can be won', () => {
    const world = enterLevel(level)
    const seconds = playThrough(world)
    expect(world.state, `after ${seconds} seconds with ${world.player.health} health`).toBe('done')
    expect(world.player.hasKey).toBe(true)
  })
})

/** A player who turns to whoever is there, zaps, and otherwise goes to the key and then to the lift. */
function playThrough(world: World): number {
  const { level, player } = world
  const lift = [...Array(level.width * level.height).keys()].find((at) => level.wallAt(at % level.width, Math.floor(at / level.width)) === 'X')!
  const liftPlace = { x: (lift % level.width) + 0.5, y: Math.floor(lift / level.width) + 0.5 }
  let time = 0
  for (; time < 400 && world.state === 'playing'; time += STEP) {
    const enemy = world.robots.find((robot) => robot.state !== 'off' && canSee(world, player, robot))
    const isPressOn = world.robots.some((robot) => robot.kind === 'press' && robot.state !== 'off')
    const coffee = player.health < 60 && world.items.find((item) => item.kind === 'coffee' && world.distances.has(squareOf(world, item.x, item.y)))
    const goal =
      coffee || (!player.hasKey ? world.items.find((item) => item.kind === 'key')! : isPressOn ? world.robots.find((it) => it.kind === 'press')! : liftPlace)
    const isOpen = (x: number, y: number) => player.hasKey || !world.doors.some((door) => door.isLocked && door.x === x && door.y === y)
    // Measured from the goal, each step goes to the neighbor that is closer to it.
    const from = goal === liftPlace ? { ...liftPlace, y: liftPlace.y - (liftPlace.y > level.height - 1 ? 1 : 0), x: liftPlace.x + (liftPlace.y > level.height - 1 ? 0 : 1) } : goal
    const ways = measure(level, from, isOpen)
    const [x, y] = [Math.floor(player.x), Math.floor(player.y)]
    const next = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => ({ x: x + dx!, y: y + dy! }))
      .sort((a, b) => (ways.get(a.y * level.width + a.x) ?? 999) - (ways.get(b.y * level.width + b.x) ?? 999))[0]!
    const step = ways.get(y * level.width + x) === 0 ? (goal === liftPlace ? liftPlace : goal) : { x: next.x + 0.5, y: next.y + 0.5 }
    const target = enemy ?? step
    const wanted = Math.atan2(target.y - player.y, target.x - player.x)
    const off = Math.atan2(Math.sin(wanted - player.angle), Math.cos(wanted - player.angle))
    const turn = Math.max(-1, Math.min(1, off / (2.7 * STEP)))
    const isDodging = enemy && enemy.kind !== 'sweeper'
    stepWorld(
      world,
      {
        turn,
        forward: enemy ? 0 : Math.abs(off) < 0.4 ? 1 : 0,
        sideways: isDodging ? Math.sign(Math.sin(time * 2.2)) : 0,
        isFiring: findTarget(world) !== undefined,
      },
      STEP,
      () => {},
    )
  }
  return time
}

test('walls stop you, and you slide along them', () => {
  const world = enterAlone()
  world.player.angle = -Math.PI / 4
  const { x, y } = world.player
  run(world, 0.5, { forward: 1 })
  expect(world.player.x).toBeGreaterThan(x + 0.5)
  expect(world.player.y).toBeGreaterThanOrEqual(1.25)
  expect(world.player.y).toBeLessThan(y)
})

test('a door opens when you come close, and closes behind you', () => {
  const world = enterAlone()
  Object.assign(world.player, { x: 3.5, y: 2.5, angle: 0 })
  const door = world.doors.find((it) => it.x === 5 && it.y === 2)!
  expect(run(world, 1.6, { forward: 1 })).toContain('door')
  expect(world.player.x).toBeGreaterThan(6)
  run(world, 1, { forward: 1 })
  run(world, 3)
  expect(door.open).toBe(0)
})

test('a locked door wants the key', () => {
  const world = enterAlone()
  Object.assign(world.player, { x: 12.5, y: 12.5, angle: -Math.PI / 2 })
  expect(run(world, 1, { forward: 1 })).toContain('locked')
  expect(world.player.y).toBeGreaterThan(12)
  world.player.hasKey = true
  run(world, 1.5, { forward: 1 })
  expect(world.player.y).toBeLessThan(11)
})

test('a robot wakes up when it hears a zap, also behind a door', () => {
  const world = enterLevel(LEVELS[0]!)
  Object.assign(world.player, { x: 3.98, y: 2.5, angle: 0 })
  run(world, 0.02, { forward: 1 })
  expect(world.robots.every((robot) => robot.state === 'asleep')).toBe(true)
  run(world, 0.02, { isFiring: true })
  expect(world.robots.some((robot) => robot.state === 'awake')).toBe(true)
  expect(world.robots.some((robot) => robot.state === 'asleep')).toBe(true)
})

test('zaps go to the closest one in front, and not through walls', () => {
  const world = enterLevel(LEVELS[0]!)
  const [first, second] = world.robots as [World['robots'][0], World['robots'][0]]
  world.robots.splice(2)
  Object.assign(world.player, { x: 6.5, y: 3.5, angle: 0 })
  Object.assign(first, { x: 9.5, y: 3.5 })
  Object.assign(second, { x: 8.5, y: 3.5 })
  expect(findTarget(world)).toBe(second)
  world.player.angle = Math.PI / 2
  expect(findTarget(world)).toBeUndefined()
  world.player.angle = 0
  Object.assign(second, { x: 13.5 })
  Object.assign(first, { x: 14.5 })
  expect(findTarget(world)).toBeUndefined()
})

test('a spark hurts, unless you step aside', () => {
  const hit = enterLevel(LEVELS[0]!)
  const missed = enterLevel(LEVELS[0]!)
  for (const world of [hit, missed]) {
    const welder = world.robots.find((robot) => robot.kind === 'welder')!
    world.robots.splice(0, Infinity, welder)
    Object.assign(welder, { x: 10.5, y: 3.5, state: 'awake', reload: 0 })
    Object.assign(world.player, { x: 6.5, y: 3.5, angle: 0 })
  }
  expect(run(hit, 1.6)).toContain('hurt')
  expect(hit.player.health).toBe(88)
  run(missed, 0.55)
  expect(run(missed, 1, { sideways: -1 })).not.toContain('hurt')
})

test('the remote recharges a little, so nobody is stuck', () => {
  const world = enterAlone()
  world.player.charge = 0
  expect(run(world, 0.1, { isFiring: true })).toContain('empty')
  run(world, 20)
  expect(world.player.charge).toBe(5)
})

test('things stay on the floor when you do not need them', () => {
  const world = enterAlone()
  const coffee = world.items.find((item) => item.kind === 'coffee')!
  Object.assign(world.player, { x: coffee.x, y: coffee.y })
  run(world, 0.1)
  expect(world.items).toContain(coffee)
  world.player.health = 40
  expect(run(world, 0.1)).toEqual(['coffee'])
  expect(world.player.health).toBe(75)
})

test('the lift waits until the big press is off', () => {
  const world = enterLevel(LEVELS[2]!)
  const press = world.robots.find((robot) => robot.kind === 'press')!
  world.robots.splice(0, Infinity, press)
  Object.assign(press, { x: 8.5, y: 10.5 })
  Object.assign(world.player, { x: 11.5, y: 13.7, health: 1000 })
  expect(run(world, 0.05)).toContain('lift blocked')
  press.state = 'off'
  expect(run(world, 0.05)).toEqual(['done'])
})

test('health and charge go along to the next floor, with a minimum', () => {
  const world = enterAlone()
  Object.assign(world.player, { health: 12, charge: 44, hasKey: true })
  world.score = 700
  const next = enterLevel(LEVELS[1]!, world)
  expect(next.player).toMatchObject({ health: 50, charge: 44, hasKey: false })
  expect(next.score).toBe(700)
})
