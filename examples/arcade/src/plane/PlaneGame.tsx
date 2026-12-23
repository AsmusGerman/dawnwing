import { component, css, onCleanup, onMount, signal, when } from 'dawnwing'
import Phaser from 'phaser'
import { bestOf } from '../shared/best'
import { onPage } from '../shared/listen'
import { Notice } from '../shared/Notice'
import { createRandom } from '../shared/random'
import { play } from '../shared/sound'
import { createSteps } from '../shared/steps'
import { drawPlane, drawSky, drawTower, makeTextures } from './drawing'
import { flap, SKY, startFlight, stepFlight, type Flight } from './rules'

type Phase = 'ready' | 'flying' | 'over'

const styles = css`
  :scope {
    position: relative;
    height: 100%;
    overflow: hidden;
    background: #9ed8f5;
    touch-action: none;
    user-select: none;
    --veil: rgb(18 63 92 / 45%);
    --on-veil: #ffffff;
    --action: #ff6b4a;
    --on-action: #2b0f08;
  }
  .stage {
    position: absolute;
    inset: 0;
  }
  .score {
    position: absolute;
    inset: 1rem 0 auto;
    margin: 0;
    color: white;
    font-size: clamp(3rem, 9vw, 4.75rem);
    font-weight: 800;
    line-height: 1;
    letter-spacing: -0.04em;
    text-align: center;
    text-shadow: 0 3px 0 rgb(18 63 92 / 35%);
    pointer-events: none;
  }
`

const STEP = 1 / 120

/** Dawnwing shows the score and the notices, Phaser draws the sky, and the rules know neither. */
const PlaneGame = component(() => {
  const phase = signal<Phase>('ready')
  const passed = signal(0)
  const best = bestOf('plane')
  const now = when(() => phase.get(), ['ready', 'flying', 'over'])

  let flight: Flight = startFlight()
  let stage!: HTMLElement
  /** After a crash, a tap that was still meant for the plane must not start the next flight. */
  let canRestart = true

  function tap(): void {
    if (phase.get() === 'over') return
    if (phase.get() === 'ready') phase.set('flying')
    flap(flight)
    play({ from: 330, to: 620, seconds: 0.09, volume: 0.06 })
  }

  function restart(): void {
    if (!canRestart) return
    flight = startFlight()
    passed.set(0)
    phase.set('ready')
  }

  function step(random: () => number, view: number): void {
    if (phase.get() === 'ready') return
    const wasOver = flight.isOver
    stepFlight(flight, STEP, view, random)
    if (flight.passed !== passed.get()) {
      passed.set(flight.passed)
      play({ from: 780, seconds: 0.08 }, { from: 1170, seconds: 0.16, after: 0.07 })
    }
    if (flight.isOver && !wasOver) {
      phase.set('over')
      best.offer(flight.passed)
      canRestart = false
      setTimeout(() => (canRestart = true), 450)
      play({ from: 0.35, wave: 'noise', seconds: 0.35, volume: 0.16 }, { from: 300, to: 70, seconds: 0.4 })
    }
  }

  onPage('keydown', (event) => {
    if (event.repeat || !['Space', 'ArrowUp', 'KeyW'].includes(event.code)) return
    // A button that has the focus is pressed by the same key.
    if (event.target instanceof HTMLElement && event.target.closest('button, a')) return
    event.preventDefault()
    if (phase.get() === 'over') restart()
    else tap()
  })

  // Phaser measures the element, so it has to be in the page.
  onMount(() => {
    const game = createPicture(stage, () => flight, step)
    onCleanup(() => game.destroy(true))
  })

  return (
    <div class={styles}>
      <div
        class="stage"
        role="application"
        aria-label="Paper Plane. Press space to rise."
        ref={(element) => (stage = element)}
        onPointerdown={tap}
      />
      <now.flying>
        <p class="score">{passed.get()}</p>
      </now.flying>
      <now.ready>
        <Notice title="Paper Plane" action="Take off" onAction={tap}>
          <p>Tap, click or press space to rise. Fly through the gaps between the towers.</p>
        </Notice>
      </now.ready>
      <now.over>
        <Notice title={passed.get() === 1 ? '1 tower' : `${passed.get()} towers`} action="Fly again" onAction={restart}>
          <p>{passed.get() > 0 && passed.get() === best.score.get() ? 'That is your best flight.' : `Your best is ${best.score.get()}.`}</p>
        </Notice>
      </now.over>
    </div>
  )
})

export default PlaneGame

/** The picture is always 640 high, and as wide as the screen allows. */
function createPicture(stage: HTMLElement, flight: () => Flight, step: (random: () => number, view: number) => void) {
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
