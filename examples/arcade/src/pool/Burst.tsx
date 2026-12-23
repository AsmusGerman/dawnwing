import { component, inject, onCleanup } from 'dawnwing'
import { Graphics } from 'pixi.js'
import { columnOf, COLUMNS, rowOf, ROWS, type Power } from './board.model'
import { CELL, onTick, PictureContext } from './picture'

/** A flash that shows what a power reached. */
export const Burst = component<{ power: Power; at: number }>(({ power, at }) => {
  const picture = inject(PictureContext)
  const flash = new Graphics()
  const x = (columnOf(at.get()) + 0.5) * CELL
  const y = (rowOf(at.get()) + 0.5) * CELL
  picture.sparks.addChild(flash)
  onCleanup(() => flash.destroy())

  let age = 0
  onTick(picture, (seconds) => {
    age += seconds
    const thickness = CELL * 0.55 * Math.max(0, 1 - age / 0.35)
    flash.clear()
    if (thickness === 0) return
    if (power.get() === 'row') flash.rect(0, y - thickness / 2, COLUMNS * CELL, thickness)
    else if (power.get() === 'column') flash.rect(x - thickness / 2, 0, thickness, ROWS * CELL)
    else flash.circle(x, y, CELL * (power.get() === 'around' ? 1.6 : 6) * Math.min(1, age / 0.25))
    flash.fill({ color: 0xffffff, alpha: power.get() === 'kind' ? 0.35 : 0.8 })
    flash.alpha = Math.max(0, 1 - age / 0.35)
  })
  return null
})
