import { component, each, provide, when } from 'dawnwing'
import { onPage } from '../shared/listen'
import { Notice } from '../shared/Notice'
import { Floor } from './Floor'
import { FloorPlan } from './FloorPlan'
import { LEVELS } from './level.model'
import { createShift, ShiftContext } from './shift.store'
import styles from './ShiftGame.css?scoped'

const isTouch = matchMedia('(pointer: coarse)').matches
const TOUCH_HELP = 'Walk and turn with the buttons on the left, and zap with the one on the right.'
const KEYBOARD_HELP = 'Walk with W A S D, turn with the mouse or the arrow keys, zap with a click or space. Escape pauses.'

/** The page around the factory: what you have left, what just happened, and what is next. */
const ShiftGame = component(() => {
  const shift = createShift()
  provide(ShiftContext, shift)
  const { visit, health, charge, hasKey, score, message } = shift
  const now = when(() => shift.phase.get(), ['ready', 'paused', 'done', 'finished', 'over'])
  // Always one, but another one for each visit, so that nothing is left of the floor before.
  const floors = each(
    () => [visit.get()],
    ({ id }) => id,
  )

  onPage('blur', shift.pause)
  onPage('keydown', (event) => {
    if (event.key === 'Escape') shift.pause()
  })

  return (
    <div class={styles}>
      <div class="floor">
        <floors.items>{(it) => <Floor visit={it.get()} />}</floors.items>
      </div>
      <p class="say" role="status">
        {message.get()}
      </p>
      <div class="status">
        <dl>
          <div>
            <dt>{LEVELS[visit.get().floor]!.name}</dt>
            <dd>Floor {visit.get().floor + 1}</dd>
          </div>
          <div>
            <dt>Score</dt>
            <dd>{score.get()}</dd>
          </div>
          <div>
            <dt>Health</dt>
            <dd class={health.get() <= 30 && 'low'}>{health.get()}</dd>
          </div>
          <div>
            <dt>Charge</dt>
            <dd class={charge.get() <= 5 && 'low'}>{charge.get()}</dd>
          </div>
          <div>
            <dt>Key</dt>
            <dd>{hasKey.get() ? 'Yes' : 'No'}</dd>
          </div>
        </dl>
        <FloorPlan />
      </div>
      <now.ready>
        <Notice title="Night Shift" action="Clock in" onAction={shift.play}>
          <p>Find the yellow key, open the locked door and get to the lift. Switch off every robot in your way.</p>
          <p>{isTouch ? TOUCH_HELP : KEYBOARD_HELP}</p>
        </Notice>
      </now.ready>
      <now.paused>
        <Notice title="Coffee break" action="Back to work" onAction={shift.play}>
          <p>Nothing moves until you are back.</p>
        </Notice>
      </now.paused>
      <now.done>
        <Notice title={`${LEVELS[visit.get().floor]!.name} is quiet`} action="Take the lift" onAction={shift.nextFloor}>
          <p>You have {score.get()} points.</p>
        </Notice>
      </now.done>
      <now.finished>
        <Notice title="The factory sleeps" action="Work another night" onAction={shift.startOver}>
          <p>All floors are quiet, and you have {score.get()} points. Go home.</p>
        </Notice>
      </now.finished>
      <now.over>
        <Notice title="They got you" action="Try this floor again" onAction={shift.tryAgain}>
          <p>You had {score.get()} points.</p>
        </Notice>
      </now.over>
    </div>
  )
})

export default ShiftGame
