import { component, css, onCleanup, onMount, signal, when } from 'dawnwing'
import { bestOf } from '../shared/best.store'
import { onPage } from '../shared/listen'
import { Notice } from '../shared/Notice'
import { play } from '../shared/sound'
import { flap, startFlight, stepFlight, type Flight } from './plane.model'
import { createPicture, STEP } from './sky'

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
