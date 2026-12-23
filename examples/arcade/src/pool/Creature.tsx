import { component, inject, onCleanup } from 'dawnwing'
import { Container, Graphics, Sprite } from 'pixi.js'
import { columnOf, rowOf } from './board.model'
import { CELL, onTick, PictureContext, type Picture } from './picture'
import { RoundContext, type Placed } from './round.store'

const COLORS = { star: 0xff7a59, shell: 0xffd166, urchin: 0xc0a5f7, fish: 0x6cb8ff, weed: 0x59d38c, pearl: 0xfff3f1 }
const SIZE = CELL * 0.92
const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * One piece. It is a component without tags: PixiJS draws it, and Dawnwing makes it come and go with
 * its place in the list. It swims to wherever the board says it is.
 */
export const Creature = component<{ placed: Placed }>(({ placed }) => {
  const picture = inject(PictureContext)
  const { hint } = inject(RoundContext)
  const { piece } = placed.get()

  const body = new Container()
  for (const texture of [piece.kind && picture.art.pieces[piece.kind], piece.power && picture.art.powers[piece.power]]) {
    if (texture) body.addChild(new Sprite({ texture, anchor: 0.5, width: SIZE, height: SIZE }))
  }
  picture.pieces.addChild(body)

  const goal = () => {
    const { at } = placed.get()
    return { x: (columnOf(at) + 0.5) * CELL, y: (rowOf(at) + 0.5) * CELL }
  }
  const start = goal()
  // A power is made where a line was. All others fall in from above the water.
  body.position.set(start.x, piece.power ? start.y : start.y - (rowOf(placed.get().at) + 1.5) * CELL)
  let speed = 0
  let squash = piece.power ? 0.5 : 0
  let time = 0

  onTick(picture, (seconds) => {
    const { x, y } = goal()
    time += seconds
    body.x += (x - body.x) * Math.min(1, seconds * 18)
    const isFalling = y - body.y > CELL * 0.05 && Math.abs(x - body.x) < 1
    if (isFalling) {
      speed += 4200 * seconds
      body.y = Math.min(y, body.y + speed * seconds)
      if (body.y === y) squash = Math.min(speed / 9000, 0.18)
    } else {
      speed = 0
      body.y += (y - body.y) * Math.min(1, seconds * 18)
    }
    squash *= Math.max(0, 1 - seconds * 11)
    const isHinted = hint.get()?.includes(placed.get().at)
    const nudge = isHinted ? Math.sin(time * 9) * (isCalm ? 0.03 : 0.09) : 0
    body.scale.set(1 + squash + nudge, 1 - squash + nudge)
  })

  onCleanup(() => {
    if (!isCalm) addBubbles(picture, body.x, body.y, piece.kind ? COLORS[piece.kind] : 0xffffff)
    body.destroy({ children: true })
  })

  return null
})

/** They rise and fade, and take care of themselves. */
function addBubbles({ app, sparks }: Picture, x: number, y: number, color: number): void {
  for (let i = 0; i < 5; i++) {
    const bubble = new Graphics().circle(0, 0, 6 + Math.random() * 11).fill(color)
    const direction = Math.random() * Math.PI * 2
    const reach = 60 + Math.random() * 130
    bubble.position.set(x, y)
    sparks.addChild(bubble)
    let age = 0
    const tick = () => {
      const seconds = app.ticker.deltaMS / 1000
      age += seconds
      bubble.x += Math.cos(direction) * reach * seconds
      bubble.y += (Math.sin(direction) * reach - 90 * age) * seconds
      bubble.alpha = Math.max(0, 1 - age / 0.55)
      if (age < 0.55) return
      app.ticker.remove(tick)
      bubble.destroy()
    }
    app.ticker.add(tick)
  }
}
