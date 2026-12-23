import type { Random } from '../shared/random'

/** The rules of Tide Pool: a board, the swaps it allows, and what each swap sets off. */
export const COLUMNS = 7
export const ROWS = 8

export const KINDS = ['star', 'shell', 'urchin', 'fish', 'weed', 'pearl'] as const
export type Kind = (typeof KINDS)[number]

/** What a piece does when it goes: its row, its column, all around it, or everything of one kind. */
export type Power = 'row' | 'column' | 'around' | 'kind'

export interface Piece {
  readonly id: number
  /** The piece that takes a whole kind has none itself, so it never lines up with others. */
  readonly kind: Kind | undefined
  readonly power?: Power
}

/** The pieces from the top left, row by row. A hole is `undefined`, and only there within a wave. */
export type Board = readonly (Piece | undefined)[]

/** One round of clearing and falling. A swap can set off many. */
export interface Wave {
  /** The board with holes, and with the pieces that a long line made. */
  cleared: Board
  /** The board after everything fell, and new pieces came in from above. */
  fallen: Board
  points: number
  /** The powers that went off, and where. */
  bursts: { power: Power; at: number }[]
}

export const columnOf = (at: number) => at % COLUMNS
export const rowOf = (at: number) => Math.floor(at / COLUMNS)
export const areNeighbors = (a: number, b: number) =>
  Math.abs(columnOf(a) - columnOf(b)) + Math.abs(rowOf(a) - rowOf(b)) === 1

const PLACES = Array.from({ length: COLUMNS * ROWS }, (_, at) => at)

let lastId = 0
const createPiece = (random: Random): Piece => ({ id: ++lastId, kind: KINDS[Math.floor(random() * KINDS.length)]! })

/** A board where nothing lines up yet, and at least one swap is possible. */
export function createBoard(random: Random): Board {
  for (;;) {
    const board: Piece[] = []
    for (const at of PLACES) {
      do board[at] = createPiece(random)
      while (endsLine(board, at))
    }
    if (findSwap(board)) return board
  }
}

const endsLine = (board: Board, at: number) =>
  (columnOf(at) >= 2 && isSame(board, at, at - 1, at - 2)) ||
  (rowOf(at) >= 2 && isSame(board, at, at - COLUMNS, at - 2 * COLUMNS))

function isSame(board: Board, ...places: number[]): boolean {
  const kind = board[places[0]!]?.kind
  return kind !== undefined && places.every((at) => board[at]?.kind === kind)
}

export function swapped(board: Board, a: number, b: number): Board {
  const next = [...board]
  ;[next[a], next[b]] = [next[b], next[a]]
  return next
}

/** All that a swap sets off, or nothing at all if it is not allowed. */
export function swap(board: Board, a: number, b: number, random: Random): Wave[] {
  if (!areNeighbors(a, b) || !board[a] || !board[b]) return []
  const waves: Wave[] = []
  let now = swapped(board, a, b)
  let clearing = clearPowers(now, a, b) ?? clearLines(now, [a, b])
  while (clearing) {
    const { cleared, count, bursts } = clearing
    const fallen = fall(cleared, random)
    waves.push({ cleared, fallen, bursts, points: count * 10 * (waves.length + 1) })
    now = fallen
    clearing = clearLines(now, [])
  }
  return waves
}

interface Clearing {
  cleared: Board
  count: number
  bursts: Wave['bursts']
}

/** Two powers side by side always go off, and the one that takes a kind works with every neighbor. */
function clearPowers(board: Board, a: number, b: number): Clearing | undefined {
  const [first, second] = [board[a]!, board[b]!]
  if (first.power === 'kind' || second.power === 'kind') {
    const [taker, other] = first.power === 'kind' ? [a, second] : [b, first]
    if (other.power === 'kind') return clear(board, PLACES, [], [{ power: 'kind', at: taker }])
    // Next to another power, each piece of that kind gets this power too.
    const armed = board.map((piece) => (piece?.kind === other.kind && !piece?.power ? { ...piece!, power: other.power } : piece))
    const places = PLACES.filter((at) => board[at]!.kind === other.kind)
    return clear(armed, [...places, taker], [taker], [{ power: 'kind', at: taker }])
  }
  return first.power && second.power ? clear(board, [a, b]) : undefined
}

function clearLines(board: Board, moved: number[]): Clearing | undefined {
  const groups = findGroups(board)
  if (groups.length === 0) return undefined
  const clearing = clear(
    board,
    groups.flatMap(({ places }) => places),
  )
  const cleared = [...clearing.cleared]
  for (const { places, power } of groups) {
    if (!power) continue
    // It appears where the player moved something, or else in the middle.
    const at = moved.find((it) => places.includes(it)) ?? places[Math.floor(places.length / 2)]!
    cleared[at] = { id: ++lastId, kind: power === 'kind' ? undefined : board[at]!.kind, power }
  }
  return { ...clearing, cleared }
}

/** Lines of three or more. Two that share a piece count as one group. */
function findGroups(board: Board): { places: number[]; power: Power | undefined }[] {
  const lines = [...findLines(board, 1, COLUMNS, ROWS), ...findLines(board, COLUMNS, ROWS, COLUMNS)]
  const groups: (typeof lines)[] = []
  for (const line of lines) {
    const touching = groups.filter((group) => group.some((other) => other.places.some((at) => line.places.includes(at))))
    for (const group of touching) groups.splice(groups.indexOf(group), 1)
    groups.push([line, ...touching.flat()])
  }
  return groups.map((group) => {
    const longest = group.reduce((a, b) => (b.places.length > a.places.length ? b : a))
    const length = longest.places.length
    const power = length >= 5 ? 'kind' : group.length > 1 ? 'around' : length === 4 ? longest.direction : undefined
    return { places: [...new Set(group.flatMap(({ places }) => places))], power }
  })
}

function findLines(board: Board, step: number, length: number, count: number) {
  const lines: { places: number[]; direction: 'row' | 'column' }[] = []
  const direction = step === 1 ? 'row' : 'column'
  for (let line = 0; line < count; line++) {
    const start = line * (step === 1 ? COLUMNS : 1)
    let places: number[] = []
    for (let i = 0; i <= length; i++) {
      const at = start + i * step
      if (i < length && places.length > 0 && isSame(board, places[0]!, at)) {
        places.push(at)
        continue
      }
      if (places.length >= 3) lines.push({ places, direction })
      places = [at]
    }
  }
  return lines
}

/** Clears places, and all that their powers reach. `spent` have done what they do already. */
function clear(board: Board, places: number[], spent: number[] = [], started: Wave['bursts'] = []): Clearing {
  const reached = new Set(places)
  const bursts = [...started]
  // A set also goes through what is added on the way, so one power can set off the next.
  for (const at of reached) {
    const power = board[at]?.power
    if (!power || spent.includes(at)) continue
    bursts.push({ power, at })
    for (const place of reachOf(board, at, power)) reached.add(place)
  }
  return { cleared: board.map((piece, at) => (reached.has(at) ? undefined : piece)), count: reached.size, bursts }
}

function reachOf(board: Board, at: number, power: Power): number[] {
  switch (power) {
    case 'row':
      return PLACES.filter((it) => rowOf(it) === rowOf(at))
    case 'column':
      return PLACES.filter((it) => columnOf(it) === columnOf(at))
    case 'around':
      return PLACES.filter((it) => Math.abs(rowOf(it) - rowOf(at)) <= 1 && Math.abs(columnOf(it) - columnOf(at)) <= 1)
    case 'kind': {
      const amounts = KINDS.map((kind) => PLACES.filter((it) => board[it]?.kind === kind))
      return amounts.reduce((a, b) => (b.length > a.length ? b : a))
    }
  }
}

function fall(board: Board, random: Random): Board {
  const next: (Piece | undefined)[] = []
  for (let column = 0; column < COLUMNS; column++) {
    const stack = PLACES.filter((at) => columnOf(at) === column && board[at]).map((at) => board[at]!)
    while (stack.length < ROWS) stack.unshift(createPiece(random))
    stack.forEach((piece, row) => (next[row * COLUMNS + column] = piece))
  }
  return next
}

const isAllowed = (board: Board, a: number, b: number) => {
  const [first, second] = [board[a], board[b]]
  if (first?.power === 'kind' || second?.power === 'kind' || (first?.power && second?.power)) return true
  return findGroups(swapped(board, a, b)).length > 0
}

/** A swap that is possible, or nothing if the board is stuck. */
export function findSwap(board: Board): [number, number] | undefined {
  for (const at of PLACES) {
    if (columnOf(at) + 1 < COLUMNS && isAllowed(board, at, at + 1)) return [at, at + 1]
    if (rowOf(at) + 1 < ROWS && isAllowed(board, at, at + COLUMNS)) return [at, at + COLUMNS]
  }
  return undefined
}

/** The same pieces in other places, for when no swap is left. */
export function shuffle(board: Board, random: Random): Board {
  // Some mixes cannot be laid out without a line, so do not try forever.
  for (let attempt = 0; attempt < 200; attempt++) {
    const next = [...board]
    for (let i = next.length - 1; i > 0; i--) {
      const other = Math.floor(random() * (i + 1))
      ;[next[i], next[other]] = [next[other], next[i]]
    }
    if (findGroups(next).length === 0 && findSwap(next)) return next
  }
  return createBoard(random)
}

export const MOVES = 20
export const goalOf = (level: number) => 1000 + 150 * (level - 1)
