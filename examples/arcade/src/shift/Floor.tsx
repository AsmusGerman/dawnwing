import { component, css, each, effect, inject, onCleanup, onMount, provide } from 'dawnwing'
import { createSteps } from '../shared/steps'
import { captureMouse, createHeld } from './controls'
import { drawPixels, REMOTE } from './drawings'
import { ShiftContext, type Visit } from './shift'
import { createStage, StageContext } from './stage'
import { DoorFigure, ItemFigure, RobotFigure, SparkFigure } from './Things'

const styles = css`
  :scope {
    position: relative;
    height: 100%;
    overflow: hidden;
    touch-action: none;
    user-select: none;
    container-type: size;
  }
  .view {
    height: 100%;
  }
  canvas {
    image-rendering: pixelated;
  }
  .view > canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  .aim {
    position: absolute;
    inset: 50% auto auto 50%;
    width: 6px;
    height: 6px;
    margin: -3px;
    background: #6cf0e4;
  }
  .remote {
    position: absolute;
    bottom: -4cqh;
    /* To the right, because what you aim at is in the middle. */
    left: calc(50% - 6cqh);
    width: 46cqh;
    height: 46cqh;
    pointer-events: none;
  }
  .remote canvas {
    width: 100%;
    height: 100%;
  }
  .beam,
  .wound {
    position: absolute;
    inset: 0;
    opacity: 0;
    pointer-events: none;
  }
  .beam {
    background: #6cf0e4;
    clip-path: polygon(50% 49.8%, 50% 50.2%, calc(50% + 16cqh) 64%, calc(50% + 18cqh) 61%);
  }
  .wound {
    background: #ff3b2f;
  }
  .pad {
    display: none;
    position: absolute;
    inset: auto 0 0;
    justify-content: space-between;
    align-items: end;
    padding: 1rem;
  }
  .moves {
    display: grid;
    grid-template: 'a up b' 'left down right' / 3.75rem 3.75rem 3.75rem;
    gap: 0.4rem;
  }
  .pad button {
    height: 3.75rem;
    border: 0;
    border-radius: 12px;
    background: rgb(255 233 184 / 28%);
    color: #ffe9b8;
    font: inherit;
    font-size: 1.25rem;
    touch-action: none;
  }
  .pad .fire {
    width: 6.5rem;
    height: 6.5rem;
    border-radius: 50%;
    background: rgb(18 181 166 / 65%);
    color: #ffffff;
    font-weight: 700;
  }
  @media (pointer: coarse) {
    .pad {
      display: flex;
    }
    /* Between the buttons. */
    .remote {
      left: calc(50% - 6rem);
      width: 14rem;
      height: 14rem;
    }
    .beam {
      clip-path: polygon(50% 49.8%, 50% 50.2%, calc(50% + 1.4rem) calc(100% - 12rem), calc(50% + 0.8rem) calc(100% - 12rem));
    }
  }
`

const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches

/** What you see while you walk around on one floor. A new visit starts with a new one. */
export const Floor = component<{ visit: Visit }>(({ visit }) => {
  const shift = inject(ShiftContext)
  const { world } = visit.get()
  const stage = createStage(world)
  provide(StageContext, stage)

  const robots = each(
    () => world.robots,
    (robot) => robot.id,
  )
  const doors = each(
    () => world.doors,
    (door) => `${door.x} ${door.y}`,
  )
  const items = each(
    () => shift.items.get(),
    (item) => item.id,
  )
  const sparks = each(
    () => shift.sparks.get(),
    (spark) => spark.id,
  )

  const isPlaying = () => shift.phase.get() === 'playing'
  const held = createHeld(isPlaying)
  const step = createSteps(() => shift.step(held.read(), 1 / 120))
  const mouse = captureMouse(
    stage.canvas,
    (angle) => {
      if (isPlaying()) world.player.angle += angle
    },
    shift.pause,
  )

  let remote!: HTMLElement
  let frame = 0
  let last = 0
  let swing = 0
  let kick = 0

  function draw(now: number): void {
    frame = requestAnimationFrame(draw)
    const seconds = Math.min((now - last) / 1000, 0.1)
    last = now
    // One picture is enough while nothing moves, but the first one has to be there.
    if (!isPlaying() && swing > 0) return
    const { x, y } = world.player
    if (isPlaying()) step(seconds)
    stage.draw(world.player, seconds)
    swing += Math.hypot(world.player.x - x, world.player.y - y) * 3 + 0.0001
    kick *= Math.max(0, 1 - seconds * 9)
    const [side, down] = isCalm ? [0, 0] : [Math.sin(swing) * 2.5, Math.abs(Math.cos(swing)) * 2.5]
    remote.style.transform = `translate(${side}%, ${down + kick * 9}%)`
  }
  onMount(() => (frame = requestAnimationFrame(draw)))
  onCleanup(() => cancelAnimationFrame(frame))

  effect(() => {
    if (isPlaying()) void mouse.capture()
    else {
      held.clear()
      mouse.release()
    }
  })

  const flash = (element: Element, opacity: number, duration: number) => element.animate([{ opacity }, { opacity: 0 }], { duration })
  /** Runs when a counter goes up, and not for where it starts. */
  const onRise = (count: () => number, answer: () => void) => {
    let known = count()
    effect(() => {
      if (count() > known) answer()
      known = count()
    })
  }

  const hold = (action: Parameters<typeof held.press>[0]) => ({
    onPointerdown: (event: PointerEvent) => {
      event.stopPropagation()
      held.press(action)
    },
    onPointerup: () => held.release(action),
    onPointercancel: () => held.release(action),
    onPointerleave: () => held.release(action),
  })

  function press(event: PointerEvent): void {
    if (event.pointerType !== 'mouse') return
    if (mouse.isCaptured()) held.press('fire')
    else if (isPlaying()) void mouse.capture()
  }

  return (
    <div class={styles} onPointerdown={press} onPointerup={() => held.release('fire')}>
      <div class="view" role="img" aria-label="The factory at night, as you see it.">
        {stage.canvas}
      </div>
      <robots.items>{(robot) => <RobotFigure robot={robot.get()} />}</robots.items>
      <items.items>{(item) => <ItemFigure item={item.get()} />}</items.items>
      <sparks.items>{(spark) => <SparkFigure spark={spark.get()} />}</sparks.items>
      <doors.items>
        {(door) => <DoorFigure door={door.get()} isAcross={Boolean(world.level.wallAt(door.get().x - 1, door.get().y))} />}
      </doors.items>
      <div
        class="beam"
        ref={(beam) =>
          onRise(
            () => shift.zaps.get(),
            () => {
              kick = 1
              flash(beam, 0.9, 110)
            },
          )
        }
      />
      <div class="aim" />
      <div class="remote" ref={(element) => (remote = element)}>
        {drawPixels(REMOTE)}
      </div>
      <div
        class="wound"
        ref={(wound) =>
          onRise(
            () => shift.wounds.get(),
            () => flash(wound, isCalm ? 0.2 : 0.45, 260),
          )
        }
      />
      <div class="pad">
        <div class="moves">
          <button type="button" style="grid-area: up" aria-label="Forward" {...hold('forward')}>
            ▲
          </button>
          <button type="button" style="grid-area: left" aria-label="Turn left" {...hold('turn left')}>
            ◀
          </button>
          <button type="button" style="grid-area: down" aria-label="Back" {...hold('back')}>
            ▼
          </button>
          <button type="button" style="grid-area: right" aria-label="Turn right" {...hold('turn right')}>
            ▶
          </button>
        </div>
        <button type="button" class="fire" {...hold('fire')}>
          Zap
        </button>
      </div>
    </div>
  )
})
