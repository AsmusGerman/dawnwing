import { beforeEach, describe, expect, test } from 'vitest'
import { createScope } from '../../../src'
import {
  COLUMNS,
  createBoard,
  findSwap,
  KINDS,
  MOVES,
  ROWS,
  shuffle,
  swap,
  type Board,
  type Kind,
  type Piece,
  type Power,
} from '../../../examples/arcade/src/pool/board.model'
import { createRound } from '../../../examples/arcade/src/pool/round.store'
import { createRandom, type Random } from '../../../examples/arcade/src/shared/random'
import { isSoundOn } from '../../../examples/arcade/src/shared/sound'

const at = (column: number, row: number) => row * COLUMNS + column

/** A board without any line, with some pieces that a test puts there. */
function boardWith(pieces: [column: number, row: number, kind: Kind | undefined, power?: Power][]): Board {
  const board: Piece[] = Array.from({ length: COLUMNS * ROWS }, (_, i) => ({
    id: -1 - i,
    kind: KINDS[3 + ((i % COLUMNS) + 2 * Math.floor(i / COLUMNS)) % 3]!,
  }))
  for (const [column, row, kind, power] of pieces) board[at(column, row)] = { ...board[at(column, row)]!, kind, power }
  return board
}

const show = (board: Board) => board.map((piece) => (piece ? `${piece.kind ?? '-'} ${piece.power ?? ''}` : 'hole'))
const holes = (board: Board) => board.flatMap((piece, i) => (piece ? [] : [i]))

function hasLine(board: Board): boolean {
  const isSame = (...places: number[]) => board[places[0]!]!.kind !== undefined && places.every((it) => board[it]?.kind === board[places[0]!]!.kind)
  return board.some(
    (_, i) => (i % COLUMNS < COLUMNS - 2 && isSame(i, i + 1, i + 2)) || (i < COLUMNS * (ROWS - 2) && isSame(i, i + COLUMNS, i + 2 * COLUMNS)),
  )
}

let random: Random
beforeEach(() => (random = createRandom(7)))

test('a new board has no line, and a swap to begin with', () => {
  for (let i = 0; i < 200; i++) {
    const board = createBoard(random)
    expect(hasLine(board)).toBe(false)
    expect(swap(board, ...findSwap(board)!, random).length).toBeGreaterThan(0)
  }
})

describe('a swap', () => {
  test('without a line is not allowed, and neither is one between pieces that are apart', () => {
    const board = boardWith([[0, 0, 'star'], [2, 0, 'star'], [2, 1, 'star']])
    expect(swap(board, at(5, 5), at(6, 5), random)).toEqual([])
    expect(swap(board, at(0, 0), at(2, 0), random)).toEqual([])
  })

  test('clears three in a line', () => {
    const board = boardWith([[0, 0, 'star'], [1, 1, 'star'], [2, 0, 'star']])
    const [first] = swap(board, at(1, 0), at(1, 1), random)
    expect(holes(first!.cleared)).toEqual([at(0, 0), at(1, 0), at(2, 0)])
    expect(first!.points).toBe(30)
  })

  test.each<[string, [number, number][], Power]>([
    ['four in a row clear a row', [[0, 4], [1, 5], [2, 4], [3, 4]], 'row'],
    ['five in a row clear a kind', [[0, 4], [1, 5], [2, 4], [3, 4], [4, 4]], 'kind'],
    ['a corner clears around', [[1, 5], [2, 4], [3, 4], [1, 3], [1, 2]], 'around'],
  ])('%s later', (_, places, power) => {
    const board = boardWith(places.map(([column, row]) => [column, row, 'star']))
    const [first] = swap(board, at(1, 4), at(1, 5), random)
    expect(first!.cleared[at(1, 4)]).toMatchObject({ power, kind: power === 'kind' ? undefined : 'star' })
    expect(holes(first!.cleared)).toHaveLength(places.length - 1)
  })
})

describe('a power', () => {
  test('goes off when its piece is in a line, and can set off another', () => {
    const board = boardWith([[0, 0, 'star', 'row'], [1, 1, 'star'], [2, 0, 'star'], [5, 0, 'shell', 'column']])
    const [first] = swap(board, at(1, 0), at(1, 1), random)
    expect(first!.bursts.map(({ power }) => power)).toEqual(['row', 'column'])
    expect(holes(first!.cleared)).toHaveLength(COLUMNS + ROWS - 1)
  })

  test('that takes a kind takes the kind of its neighbor', () => {
    const board = boardWith([[3, 3, undefined, 'kind'], [4, 3, 'star'], [0, 7, 'star'], [6, 0, 'star']])
    const [first] = swap(board, at(3, 3), at(4, 3), random)
    expect(new Set(holes(first!.cleared))).toEqual(new Set([at(3, 3), at(4, 3), at(0, 7), at(6, 0)]))
  })

  test('that takes a kind gives them all the power of its neighbor', () => {
    const board = boardWith([[3, 3, undefined, 'kind'], [4, 3, 'star', 'row'], [0, 7, 'star']])
    const [first] = swap(board, at(3, 3), at(4, 3), random)
    expect(holes(first!.cleared)).toEqual([...Array(COLUMNS).keys()].flatMap((x) => [at(x, 3), at(x, 7)]).sort((a, b) => a - b))
  })

  test('two that take a kind clear everything', () => {
    const board = boardWith([[3, 3, undefined, 'kind'], [4, 3, undefined, 'kind']])
    expect(holes(swap(board, at(3, 3), at(4, 3), random)[0]!.cleared)).toHaveLength(COLUMNS * ROWS)
  })
})

test('after thousands of swaps, no piece is lost, doubled or left hanging', () => {
  let board = createBoard(random)
  for (let i = 0; i < 3000; i++) {
    const from = Math.floor(random() * board.length)
    const waves = swap(board, from, random() < 0.5 ? from + 1 : from + COLUMNS, random)
    for (const { cleared, fallen } of waves) {
      const stay = cleared.filter((piece) => piece !== undefined)
      expect(fallen).toHaveLength(COLUMNS * ROWS)
      expect(new Set(fallen.map((piece) => piece!.id)).size).toBe(COLUMNS * ROWS)
      expect(stay.every((piece) => fallen.includes(piece))).toBe(true)
    }
    if (waves.length > 0) {
      board = waves.at(-1)!.fallen
      expect(hasLine(board)).toBe(false)
    }
    if (!findSwap(board)) board = shuffle(board, random)
  }
})

test('mixing keeps the pieces', () => {
  const board = createBoard(random)
  const mixed = shuffle(board, random)
  expect(show(mixed).sort()).toEqual(show(board).sort())
  expect(show(mixed)).not.toEqual(show(board))
})

describe('a round', () => {
  const start = () => {
    isSoundOn.set(false)
    let round!: ReturnType<typeof createRound>
    const dispose = createScope(() => (round = createRound({ random, pause: () => Promise.resolve() })))
    return { dispose, round }
  }
  const boardOf = (round: ReturnType<typeof createRound>) => round.pieces().map(({ piece }) => piece)

  test('counts moves, but not for a swap that is not allowed', async () => {
    const { dispose, round } = start()
    const before = boardOf(round)
    const board = boardOf(round)
    const wrong = board.findIndex((_, i) => i % COLUMNS < COLUMNS - 1 && swap(board, i, i + 1, createRandom(1)).length === 0)
    await round.trySwap(wrong, wrong + 1)
    expect(round.moves.get()).toBe(MOVES)
    expect(boardOf(round)).toEqual(before)
    await round.trySwap(...findSwap(board)!)
    expect(round.moves.get()).toBe(MOVES - 1)
    expect(round.score.get()).toBeGreaterThanOrEqual(30)
    dispose()
  })

  test('ends when the moves or the goal are reached, and goes on from there', async () => {
    const { dispose, round } = start()
    let levels = 0
    while (round.phase.get() !== 'lost' && levels < 20) {
      while (round.phase.get() === 'playing') await round.trySwap(...findSwap(boardOf(round))!)
      if (round.phase.get() !== 'won') continue
      const total = round.banked.get() + round.score.get()
      round.nextLevel()
      levels++
      expect(round.level.get()).toBe(levels + 1)
      expect(round.banked.get()).toBe(total)
      expect(round.moves.get()).toBe(MOVES)
    }
    expect(round.phase.get()).toBe('lost')
    expect(round.moves.get()).toBe(0)
    round.startOver()
    expect([round.level.get(), round.banked.get(), round.score.get()]).toEqual([1, 0, 0])
    dispose()
  })
})
