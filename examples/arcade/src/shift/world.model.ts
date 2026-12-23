import type { ItemKind, Level, Point, RobotKind } from './level.model'

/** The rules of Night Shift. One square is 1 long, and an angle of 0 looks along x. */

export interface Door {
  readonly x: number
  readonly y: number
  isLocked: boolean
  /** From 0, closed, to 1. */
  open: number
  /** How long it stays open. */
  wait: number
}

export interface Robot extends Point {
  readonly id: number
  readonly kind: RobotKind
  health: number
  state: 'asleep' | 'awake' | 'aiming' | 'stunned' | 'off'
  /** What is left of its state, in seconds. */
  timer: number
  /** Until it can attack again. */
  reload: number
}

export interface Item extends Point {
  readonly id: number
  readonly kind: ItemKind
}

/** A spark that a robot threw. You can step out of its way. */
export interface Spark extends Point {
  readonly id: number
  readonly dx: number
  readonly dy: number
}

export interface Controls {
  /** From -1 to 1. */
  forward: number
  sideways: number
  turn: number
  isFiring: boolean
}

export type Happening =
  | 'zap'
  | 'empty'
  | 'hit'
  | 'switched off'
  | 'hurt'
  | 'spark'
  | 'door'
  | 'locked'
  | 'lift blocked'
  | 'done'
  | 'over'
  | ItemKind

export interface World {
  readonly level: Level
  readonly player: Point & { angle: number; health: number; charge: number; hasKey: boolean; reload: number }
  readonly doors: Door[]
  readonly robots: Robot[]
  /** These two are new lists whenever something comes or goes. */
  items: readonly Item[]
  sparks: readonly Spark[]
  /** The squares that the player has seen. */
  readonly seen: Set<number>
  score: number
  seconds: number
  state: 'playing' | 'done' | 'over'
  /** How far each square is from the player, on foot. */
  distances: Map<number, number>
}

export const FULL_CHARGE = 60
const SPARE_CHARGE = 5
const WALK = 3.3
const TURN = 2.7
const BODY = 0.25

export const ROBOTS: Record<RobotKind, { health: number; speed: number; size: number; points: number }> = {
  sweeper: { health: 1, speed: 2.1, size: 0.3, points: 50 },
  welder: { health: 3, speed: 1.3, size: 0.32, points: 100 },
  press: { health: 18, speed: 0.9, size: 0.45, points: 1000 },
}

let lastId = 0

export function enterLevel(level: Level, before?: World): World {
  const world: World = {
    level,
    player: {
      ...level.start,
      health: Math.max(before?.player.health ?? 100, 50),
      charge: Math.max(before?.player.charge ?? 20, 15),
      hasKey: false,
      reload: 0,
    },
    doors: level.doors.map((door) => ({ ...door, open: 0, wait: 0 })),
    robots: level.robots.map((robot) => ({
      ...robot,
      id: ++lastId,
      health: ROBOTS[robot.kind].health,
      state: 'asleep',
      timer: 0,
      reload: 1,
    })),
    items: level.items.map((item) => ({ ...item, id: ++lastId })),
    sparks: [],
    seen: new Set(),
    score: before?.score ?? 0,
    seconds: 0,
    state: 'playing',
    distances: new Map(),
  }
  look(world)
  return world
}

export const squareOf = ({ level }: World, x: number, y: number) => Math.floor(y) * level.width + Math.floor(x)

/** Moves everything on by a moment, and tells `happen` what can be heard. */
export function stepWorld(world: World, controls: Controls, seconds: number, happen: (what: Happening) => void): void {
  if (world.state !== 'playing') return
  world.seconds += seconds
  movePlayer(world, controls, seconds)
  moveDoors(world, seconds, happen)
  if (controls.isFiring) zap(world, happen)
  pickUp(world, happen)
  for (const robot of world.robots) moveRobot(world, robot, seconds, happen)
  moveSparks(world, seconds, happen)
  tryLift(world, happen)
  if (world.player.health <= 0) {
    world.player.health = 0
    world.state = 'over'
    happen('over')
  }
}

function movePlayer(world: World, { forward, sideways, turn }: Controls, seconds: number): void {
  const { player } = world
  const before = squareOf(world, player.x, player.y)
  player.angle += turn * TURN * seconds
  const speed = (WALK * seconds) / Math.max(1, Math.hypot(forward, sideways))
  const [cos, sin] = [Math.cos(player.angle), Math.sin(player.angle)]
  walk(world, player, (forward * cos - sideways * sin) * speed, (forward * sin + sideways * cos) * speed, BODY)

  player.reload = Math.max(0, player.reload - seconds)
  // The remote always gets a little charge back, so nobody is ever stuck without.
  if (player.charge < SPARE_CHARGE) player.charge = Math.min(SPARE_CHARGE, player.charge + seconds * 0.6)
  if (squareOf(world, player.x, player.y) !== before) look(world)
}

/** Goes as far as walls allow. Along a wall, you slide. */
function walk(world: World, body: Point, dx: number, dy: number, size: number): void {
  if (!isBlocked(world, body.x + dx, body.y, size)) body.x += dx
  if (!isBlocked(world, body.x, body.y + dy, size)) body.y += dy
}

function isBlocked(world: World, x: number, y: number, size: number): boolean {
  for (const cornerX of [x - size, x + size]) {
    for (const cornerY of [y - size, y + size]) {
      if (isSolid(world, Math.floor(cornerX), Math.floor(cornerY))) return true
    }
  }
  return world.level.tires.some((tire) => Math.hypot(tire.x - x, tire.y - y) < size + 0.34)
}

function isSolid({ level, doors }: World, x: number, y: number): boolean {
  if (level.wallAt(x, y)) return true
  const door = doors.find((it) => it.x === x && it.y === y)
  return door !== undefined && door.open < 0.75
}

/** Doors open for whoever comes close. A locked one wants the key first. */
function moveDoors(world: World, seconds: number, happen: (what: Happening) => void): void {
  const { player, robots } = world
  const isNear = (door: Door, body: Point, reach: number) => Math.hypot(door.x + 0.5 - body.x, door.y + 0.5 - body.y) < reach
  for (const door of world.doors) {
    const isPlayerNear = isNear(door, player, 1.15)
    if (door.isLocked) {
      if (!isPlayerNear) continue
      if (!player.hasKey) {
        happen('locked')
        continue
      }
      door.isLocked = false
    }
    const isWanted = isPlayerNear || robots.some((robot) => robot.state === 'awake' && isNear(door, robot, 1.05))
    if (isWanted) {
      if (door.open === 0) happen('door')
      door.wait = 1.6
    }
    door.wait -= seconds
    const isHeld = [player, ...robots].some((body) => isNear(door, body, 0.85))
    const wasOpen = door.open >= 0.75
    door.open = Math.min(1, Math.max(0, door.open + (door.wait > 0 || (isHeld && wasOpen) ? 2.6 : -2) * seconds))
    if (wasOpen !== door.open >= 0.75) look(world)
  }
}

function zap(world: World, happen: (what: Happening) => void): void {
  const { player } = world
  if (player.reload > 0) return
  player.reload = 0.32
  if (player.charge < 1) return happen('empty')
  player.charge--
  happen('zap')

  // Everyone who is not too far away on foot heard that.
  for (const robot of world.robots) {
    if (robot.state === 'asleep' && (world.distances.get(squareOf(world, robot.x, robot.y)) ?? Infinity) < 7) robot.state = 'awake'
  }
  const target = findTarget(world)
  if (!target) return
  target.health--
  if (target.health <= 0) {
    target.state = 'off'
    world.score += ROBOTS[target.kind].points
    return happen('switched off')
  }
  // The big press is too heavy to stop.
  if (target.kind !== 'press') {
    target.state = 'stunned'
    target.timer = 0.28
  } else if (target.state === 'asleep') {
    target.state = 'awake'
  }
  happen('hit')
}

/** The closest robot in front of the remote. */
export function findTarget(world: World): Robot | undefined {
  const { player } = world
  const [cos, sin] = [Math.cos(player.angle), Math.sin(player.angle)]
  let best: Robot | undefined
  let closest = Infinity
  for (const robot of world.robots) {
    if (robot.state === 'off') continue
    const [dx, dy] = [robot.x - player.x, robot.y - player.y]
    const ahead = dx * cos + dy * sin
    const aside = Math.abs(dy * cos - dx * sin)
    if (ahead <= 0 || ahead >= closest || aside > ROBOTS[robot.kind].size + 0.06) continue
    if (!canSee(world, player, robot)) continue
    best = robot
    closest = ahead
  }
  return best
}

function pickUp(world: World, happen: (what: Happening) => void): void {
  const { player } = world
  const isWanted = ({ kind }: Item) =>
    kind === 'key' || (kind === 'coffee' ? player.health < 100 : player.charge < FULL_CHARGE)
  const found = world.items.filter((item) => Math.hypot(item.x - player.x, item.y - player.y) < 0.55 && isWanted(item))
  if (found.length === 0) return
  world.items = world.items.filter((item) => !found.includes(item))
  for (const { kind } of found) {
    if (kind === 'key') player.hasKey = true
    else if (kind === 'coffee') player.health = Math.min(100, player.health + 35)
    else player.charge = Math.min(FULL_CHARGE, player.charge + 14)
    happen(kind)
  }
}

function moveRobot(world: World, robot: Robot, seconds: number, happen: (what: Happening) => void): void {
  if (robot.state === 'off') return
  const { player } = world
  const distance = Math.hypot(player.x - robot.x, player.y - robot.y)
  const isSeen = distance < 11 && canSee(world, robot, player)
  robot.reload = Math.max(0, robot.reload - seconds)
  robot.timer = Math.max(0, robot.timer - seconds)

  if (robot.state === 'asleep') {
    if (isSeen && distance < 8) robot.state = 'awake'
    return
  }
  if (robot.state === 'stunned') {
    if (robot.timer === 0) robot.state = 'awake'
    return
  }
  if (robot.state === 'aiming') {
    if (robot.timer > 0) return
    robot.state = 'awake'
    robot.reload = robot.kind === 'press' ? 1.3 : 1.9
    throwSparks(world, robot)
    return happen('spark')
  }

  if (robot.kind === 'sweeper') {
    if (distance < 0.75) {
      if (robot.reload > 0) return
      robot.reload = 0.9
      player.health -= 8
      return happen('hurt')
    }
  } else if (isSeen && robot.reload === 0) {
    // It stops and lights up first, which is the time to step aside.
    robot.state = 'aiming'
    robot.timer = 0.5
    return
  }
  if (isSeen && robot.kind !== 'sweeper' && distance < 3) return
  const goal = isSeen ? player : findWay(world, robot)
  if (!goal) return
  const away = Math.hypot(goal.x - robot.x, goal.y - robot.y) || 1
  const { speed, size } = ROBOTS[robot.kind]
  const step = (speed * seconds) / away
  walk(world, robot, (goal.x - robot.x) * step, (goal.y - robot.y) * step, Math.min(size, 0.3))
}

/** The middle of the next square on the way to the player. */
function findWay(world: World, robot: Robot): Point | undefined {
  const { level, distances } = world
  const [x, y] = [Math.floor(robot.x), Math.floor(robot.y)]
  let best: Point | undefined
  let closest = distances.get(y * level.width + x) ?? Infinity
  for (const [dx, dy] of SIDES) {
    const distance = distances.get((y + dy) * level.width + x + dx) ?? Infinity
    if (distance >= closest) continue
    closest = distance
    best = { x: x + dx + 0.5, y: y + dy + 0.5 }
  }
  return best
}

function throwSparks(world: World, { x, y, kind }: Robot): void {
  const { player } = world
  const straight = Math.atan2(player.y - y, player.x - x)
  const angles = kind === 'press' ? [-0.3, 0, 0.3] : [0]
  const speed = kind === 'press' ? 5 : 4.4
  world.sparks = [
    ...world.sparks,
    ...angles.map((angle) => ({
      id: ++lastId,
      x,
      y,
      dx: Math.cos(straight + angle) * speed,
      dy: Math.sin(straight + angle) * speed,
    })),
  ]
}

function moveSparks(world: World, seconds: number, happen: (what: Happening) => void): void {
  if (world.sparks.length === 0) return
  const { player } = world
  const gone = new Set<Spark>()
  for (const spark of world.sparks) {
    spark.x += spark.dx * seconds
    spark.y += spark.dy * seconds
    if (Math.hypot(spark.x - player.x, spark.y - player.y) < BODY + 0.12) {
      player.health -= 12
      happen('hurt')
      gone.add(spark)
    } else if (isSolid(world, Math.floor(spark.x), Math.floor(spark.y))) {
      gone.add(spark)
    }
  }
  if (gone.size > 0) world.sparks = world.sparks.filter((spark) => !gone.has(spark))
}

/** The lift takes you to the next floor, but not while the big press is running. */
function tryLift(world: World, happen: (what: Happening) => void): void {
  const { player, level, robots } = world
  const isAtLift = SIDES.some(([dx, dy]) => level.wallAt(Math.floor(player.x + dx * 0.4), Math.floor(player.y + dy * 0.4)) === 'X')
  if (!isAtLift) return
  if (robots.some((robot) => robot.kind === 'press' && robot.state !== 'off')) return happen('lift blocked')
  world.state = 'done'
  world.score += 250 + Math.max(0, Math.round(180 - world.seconds)) * 5
  happen('done')
}

const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const

/** Whether nothing solid is between two points. */
export function canSee(world: World, from: Point, to: Point): boolean {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) * 12)
  for (let i = 1; i < steps; i++) {
    const part = i / steps
    if (isSolid(world, Math.floor(from.x + (to.x - from.x) * part), Math.floor(from.y + (to.y - from.y) * part))) return false
  }
  return true
}

/** Remembers what is in sight, for the plan of the floor, and how far everything is on foot. */
function look(world: World): void {
  const { player, level, seen } = world
  for (let ray = 0; ray < 90; ray++) {
    const [dx, dy] = [Math.cos((ray * Math.PI) / 45) / 5, Math.sin((ray * Math.PI) / 45) / 5]
    let { x, y } = player
    do {
      x += dx
      y += dy
      seen.add(squareOf(world, x, y))
    } while (!isSolid(world, Math.floor(x), Math.floor(y)))
  }
  world.distances = measure(level, player, (x, y) => !world.doors.some((door) => door.isLocked && door.x === x && door.y === y))
}

/** How many squares it is from a place to all others that can be reached on foot. */
export function measure(level: Level, from: Point, canPass: (x: number, y: number) => boolean): Map<number, number> {
  const isTire = (x: number, y: number) => level.tires.some((tire) => Math.floor(tire.x) === x && Math.floor(tire.y) === y)
  const start = Math.floor(from.y) * level.width + Math.floor(from.x)
  const distances = new Map([[start, 0]])
  // A map also goes through what is added on the way.
  for (const [square, distance] of distances) {
    for (const [dx, dy] of SIDES) {
      const [x, y] = [(square % level.width) + dx, Math.floor(square / level.width) + dy]
      const next = y * level.width + x
      if (distances.has(next) || level.wallAt(x, y) || isTire(x, y) || !canPass(x, y)) continue
      distances.set(next, distance + 1)
    }
  }
  return distances
}
