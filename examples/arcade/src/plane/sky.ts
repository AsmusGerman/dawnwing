import Phaser from 'phaser'
import { createRandom } from '../shared/random'
import { createSteps } from '../shared/steps'
import { drawPlane, drawSky, drawTower, makeTextures } from './drawing'
import { SKY, type Flight } from './plane.model'

/** The rules move on in steps of this many seconds. */
export const STEP = 1 / 120

/** The picture is always 640 high, and as wide as the screen allows. */
export function createPicture(stage: HTMLElement, flight: () => Flight, step: (random: () => number, view: number) => void) {
  const widthNow = () => Math.round((SKY * Math.max(stage.clientWidth, 1)) / Math.max(stage.clientHeight, 1))
  const random = createRandom()

  class Sky extends Phaser.Scene {
    #time = 0
    #graphics!: Phaser.GameObjects.Graphics
    #plane!: Phaser.GameObjects.Image
    #far!: Phaser.GameObjects.TileSprite
    #near!: Phaser.GameObjects.TileSprite
    readonly #advance = createSteps(() => step(random, this.scale.width), STEP)

    create(): void {
      makeTextures(this)
      ;[this.#far, this.#near] = drawSky(this)
      this.#graphics = this.add.graphics()
      this.#plane = drawPlane(this)
      const observer = new ResizeObserver(() => this.scale.setGameSize(widthNow(), SKY))
      observer.observe(stage)
      this.events.once(Phaser.Scenes.Events.DESTROY, () => observer.disconnect())
    }

    override update(_: number, milliseconds: number): void {
      this.#advance(milliseconds / 1000)
      this.#time += milliseconds / 1000
      const { x, y, speed, towers, isOver } = flight()
      const { width } = this.scale
      const eye = x - width * 0.3

      this.#far.setSize(width, this.#far.height).setTilePosition(eye * 0.12, 0)
      this.#near.setSize(width, this.#near.height).setTilePosition(eye * 0.35, 0)
      this.#graphics.clear()
      for (const tower of towers) drawTower(this.#graphics, tower, tower.x - eye)
      this.#graphics.fillStyle(0x3b8f6b).fillRect(0, SKY - 40, width, 40)
      this.#graphics.fillStyle(0x57b487).fillRect(0, SKY - 40, width, 8)

      const isWaiting = x === 0
      this.#plane.setPosition(x - eye, isWaiting ? y + Math.sin(this.#time * 3) * 8 : y)
      const tilt = isWaiting ? -0.08 : Math.min(Math.max(speed / 700, -0.5), 1.1)
      this.#plane.setRotation(isOver ? 1.3 : tilt)
    }
  }

  return new Phaser.Game({
    type: Phaser.AUTO,
    parent: stage,
    width: widthNow(),
    height: SKY,
    transparent: true,
    banner: false,
    audio: { noAudio: true },
    scale: { mode: Phaser.Scale.FIT },
    // Our own listeners do this. Two would let the plane jump twice.
    input: { keyboard: false, mouse: false, touch: false },
    scene: new Sky('sky'),
  })
}
