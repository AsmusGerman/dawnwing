import { component, css, each, inject, onCleanup, provide, signal, when } from 'dawnwing'
import { Graphics } from 'pixi.js'
import { areNeighbors, columnOf, COLUMNS, rowOf, ROWS } from './board.model'
import { Burst } from './Burst'
import { Creature } from './Creature'
import { CELL, onTick, PictureContext, type Picture } from './picture'
import { RoundContext } from './round.store'

const styles = css`
  :scope {
    align-self: center;
    justify-self: center;
    /* As large as fits, with the shape of the board. */
    height: min(100%, calc(100cqw * ${ROWS / COLUMNS}));
    max-width: 100%;
    aspect-ratio: ${COLUMNS} / ${ROWS};
    border-radius: 20px;
    touch-action: none;
    cursor: pointer;
    user-select: none;
  }
  :scope:focus-visible {
    outline: 3px solid #ffd166;
    outline-offset: 5px;
  }
  canvas {
    display: block;
    width: 100% !important;
    height: 100% !important;
  }
`

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

/** The board, with everything that a mouse, a finger or the keyboard can do to it. */
export const Pool = component<{ picture: Picture }>(({ picture }) => {
  const round = inject(RoundContext)
  const drawn = picture.get()
  provide(PictureContext, drawn)
  addFloor(drawn)

  const creatures = each(round.pieces, ({ piece }) => piece.id)
  const bursts = each(
    () => round.bursts.get(),
    ({ power, at }) => `${power} ${at}`,
  )
  /** The piece that was chosen, and waits for a neighbor. */
  const picked = signal<number | undefined>(undefined)
  /** Where the keyboard is. It shows once someone uses it. */
  const cursor = signal<number | undefined>(undefined)
  const choice = when(() => (picked.get() === undefined ? undefined : { at: picked.get()! }))
  const keyboard = when(() => (cursor.get() === undefined ? undefined : { at: cursor.get()! }))

  function swapWith(at: number): void {
    const from = picked.get()
    picked.set(undefined)
    if (from !== undefined) void round.trySwap(from, at)
  }

  function choose(at: number): void {
    const from = picked.get()
    if (from !== undefined && areNeighbors(from, at)) swapWith(at)
    else picked.set(from === at ? undefined : at)
  }

  function placeOf(event: PointerEvent): number {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
    const inside = (part: number, count: number) => Math.min(count - 1, Math.max(0, Math.floor(part * count)))
    return (
      inside((event.clientY - box.top) / box.height, ROWS) * COLUMNS + inside((event.clientX - box.left) / box.width, COLUMNS)
    )
  }

  let pressed: number | undefined

  function press(event: PointerEvent): void {
    cursor.set(undefined)
    pressed = placeOf(event)
    choose(pressed)
    if (event.isPrimary) (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  }

  /** Dragging a piece onto its neighbor swaps them without letting go. */
  function drag(event: PointerEvent): void {
    if (pressed === undefined || event.buttons === 0) return
    const at = placeOf(event)
    if (at === pressed || !areNeighbors(at, pressed)) return
    picked.set(pressed)
    pressed = undefined
    swapWith(at)
  }

  function pressKey(event: KeyboardEvent): void {
    const arrow = ARROWS[event.key]
    if (!arrow && event.key !== ' ' && event.key !== 'Enter') return
    event.preventDefault()
    const at = cursor.get() ?? 0
    if (!arrow) return cursor.get() === undefined ? cursor.set(at) : choose(at)
    if (cursor.get() === undefined) return cursor.set(at)
    const column = columnOf(at) + arrow[0]
    const row = rowOf(at) + arrow[1]
    if (column < 0 || column >= COLUMNS || row < 0 || row >= ROWS) return
    const next = row * COLUMNS + column
    cursor.set(next)
    if (picked.get() !== undefined) swapWith(next)
  }

  return (
    <div
      class={styles}
      role="application"
      tabindex={0}
      aria-label="The pool. Move with the arrow keys, choose with space, then swap with an arrow key."
      onPointerdown={press}
      onPointermove={drag}
      onKeydown={pressKey}
      onBlur={() => cursor.set(undefined)}
    >
      {picture.get().app.canvas}
      <creatures.items>{(placed) => <Creature placed={placed.get()} />}</creatures.items>
      <bursts.items>{(burst) => <Burst power={burst.get().power} at={burst.get().at} />}</bursts.items>
      <choice.yes>{(place) => <Frame at={place.get().at} color={0xffffff} />}</choice.yes>
      <keyboard.yes>{(place) => <Frame at={place.get().at} color={0xffd166} />}</keyboard.yes>
    </div>
  )
})

/** A frame around a place, that breathes. */
const Frame = component<{ at: number; color: number }>(({ at, color }) => {
  const picture = inject(PictureContext)
  const line = new Graphics().roundRect(-46, -46, 92, 92, 22).stroke({ width: 7, color: color.get() })
  picture.floor.addChild(line)
  onCleanup(() => line.destroy())
  let time = 0
  onTick(picture, (seconds) => {
    time += seconds
    line.position.set((columnOf(at.get()) + 0.5) * CELL, (rowOf(at.get()) + 0.5) * CELL)
    line.scale.set(1 + Math.sin(time * 6) * 0.03)
  })
  return null
})

function addFloor({ floor }: Picture): void {
  const water = new Graphics().roundRect(0, 0, COLUMNS * CELL, ROWS * CELL, 34).fill(0x0c5059)
  for (let at = 0; at < COLUMNS * ROWS; at++) {
    if ((columnOf(at) + rowOf(at)) % 2) continue
    water.roundRect(columnOf(at) * CELL + 3, rowOf(at) * CELL + 3, CELL - 6, CELL - 6, 24).fill(0x0f5c66)
  }
  floor.addChild(water)
}
