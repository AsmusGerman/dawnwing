import { component, provide, resource, when } from 'dawnwing'
import { Notice } from '../shared/Notice'
import { createRandom } from '../shared/random'
import { goalOf } from './board.model'
import { createPicture } from './picture'
import { Pool } from './Pool'
import { createRound, RoundContext } from './round.store'
import styles from './PoolGame.css?scoped'

const wait = (milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds))

/** The numbers and the notices are tags. The board next to them is drawn with PixiJS. */
const PoolGame = component(() => {
  const round = createRound({ random: createRandom(), pause: wait })
  provide(RoundContext, round)
  const { phase, level, moves, score, banked } = round
  const goal = () => goalOf(level.get())
  const picture = resource(
    () => true,
    (_, options) => createPicture(options),
  )
  const now = when(() => phase.get(), ['won', 'lost'])

  return (
    <div class={styles}>
      <div class="side">
        <h2>Level {level.get()}</h2>
        <p class="moves">{moves.get()}</p>
        <p>{moves.get() === 1 ? 'move left' : 'moves left'}</p>
        <progress value={Math.min(score.get(), goal())} max={goal()} aria-label="Points in this level" />
        <p class="points">
          {score.get()} of {goal()} points
        </p>
      </div>
      <picture.loading>
        <p class="message">Filling the pool…</p>
      </picture.loading>
      <picture.error>
        {(error) => (
          <p class="message" role="alert">
            The pool cannot be drawn in this browser. {error.get().message}
          </p>
        )}
      </picture.error>
      <picture.data>{(ready) => <Pool picture={ready.get()} />}</picture.data>
      <now.won>
        <Notice title={`Level ${level.get()} done`} action={`Go to level ${level.get() + 1}`} onAction={round.nextLevel}>
          <p>
            You have {banked.get() + score.get()} points. The next level needs {goalOf(level.get() + 1)} more.
          </p>
        </Notice>
      </now.won>
      <now.lost>
        <Notice title="Out of moves" action="Start again" onAction={round.startOver}>
          <p>
            You reached level {level.get()} with {banked.get() + score.get()} points.
          </p>
        </Notice>
      </now.lost>
    </div>
  )
})

export default PoolGame
