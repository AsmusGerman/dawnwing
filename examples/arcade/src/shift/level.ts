/**
 * The floors of the factory. One letter is one square:
 *
 * | Walls | | Doors | | On the floor | |
 * |---|---|---|---|---|---|
 * | `#` | bricks | `D` | a door | `s` `w` `b` | a sweeper, a welder, the big press |
 * | `=` | metal | `L` | a locked door | `K` `A` `H` | the key, a battery, coffee |
 * | `T` | tools | `X` | the lift | `o` `*` | a pile of tires, a lamp |
 * | `W` | wheels | | | `>` `v` `<` `^` | where you start, and which way you look |
 */
const FLOORS = [
  {
    name: 'Assembly',
    map: `
      ##################
      #>...#.....T....H#
      #..*.D..*..T..*..#
      #....#.....D.....#
      ###D##..s..T..w..#
      #....#.....T.....#
      #.s*.#WWDWW###D###
      #....#....s..#...#
      #A...#..*....D.*.#
      ###D##.......#.w.#
      #K...#.A.....#...#
      #..*.#######L#...#
      #.s..#X..*...#..A#
      ##################`,
  },
  {
    name: 'Paint shop',
    map: `
      ====================
      =v...=......=...A.H=
      =....D..s...D..w...=
      =..*.=..*...=...*..=
      =....==D=====......=
      ===D==......===D====
      =.....o..*......w..=
      =..s......o.....*..=
      =.*..=......=......=
      ==D=====L=======D===
      =....=.....=.......=
      =.w..=..*..=..*.s..=
      =..*.=.....=.......=
      =K.A.=.....=.H...w.=
      ========X===========`,
  },
  {
    name: 'Tire store',
    map: `
      WWWWWWWWWWWWWWWWWWWWWW
      W>..W.....W....s....AW
      W...D..*..D......*...W
      W...W..w..W..........W
      WWDWWWWWWWWWWWWDWWWWWW
      W......W....o........W
      W.s..*.D...*......*..W
      W......W..o....s.....W
      W.H....W.........w...W
      WWWWDWWWWWWWLWWWWWWDWW
      W.....W...........W..W
      W..w..W.A.o...o.H.W.KW
      W..*..W..*..b..*..W*.W
      W....AW...o...o...W..W
      WWWWWWWWWWWXWWWWWWWWWW`,
  },
]

export type WallKind = '#' | '=' | 'T' | 'W' | 'X'
export type RobotKind = 'sweeper' | 'welder' | 'press'
export type ItemKind = 'key' | 'battery' | 'coffee'

export interface Point {
  x: number
  y: number
}

export interface Level {
  name: string
  width: number
  height: number
  start: Point & { angle: number }
  doors: (Point & { isLocked: boolean })[]
  robots: (Point & { kind: RobotKind })[]
  items: (Point & { kind: ItemKind })[]
  tires: Point[]
  lamps: Point[]
  /** The wall in a square. Outside of the map, everything is wall. */
  wallAt(x: number, y: number): WallKind | undefined
}

const WALLS = '#=TWX'
const ROBOTS: Record<string, RobotKind> = { s: 'sweeper', w: 'welder', b: 'press' }
const ITEMS: Record<string, ItemKind> = { K: 'key', A: 'battery', H: 'coffee' }
const DIRECTIONS = '>v<^'

export const LEVELS: Level[] = FLOORS.map(readLevel)

function readLevel({ name, map }: { name: string; map: string }): Level {
  const rows = map.trim().split('\n').map((row) => row.trim())
  const level: Level = {
    name,
    width: rows[0]!.length,
    height: rows.length,
    start: { x: 0, y: 0, angle: 0 },
    doors: [],
    robots: [],
    items: [],
    tires: [],
    lamps: [],
    wallAt(x, y) {
      const letter = rows[y]?.[x] ?? '#'
      return WALLS.includes(letter) ? (letter as WallKind) : undefined
    },
  }
  rows.forEach((row, y) =>
    [...row].forEach((letter, x) => {
      // Things stand in the middle of their square.
      const place = { x: x + 0.5, y: y + 0.5 }
      if (letter === 'D' || letter === 'L') level.doors.push({ x, y, isLocked: letter === 'L' })
      else if (letter === 'o') level.tires.push(place)
      else if (letter === '*') level.lamps.push(place)
      else if (ROBOTS[letter]) level.robots.push({ ...place, kind: ROBOTS[letter] })
      else if (ITEMS[letter]) level.items.push({ ...place, kind: ITEMS[letter] })
      else if (DIRECTIONS.includes(letter)) level.start = { ...place, angle: (DIRECTIONS.indexOf(letter) * Math.PI) / 2 }
    }),
  )
  return level
}
