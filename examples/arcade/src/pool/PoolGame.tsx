import { component, css, provide, resource, when } from 'dawnwing'
import { Notice } from '../shared/Notice'
import { createRandom } from '../shared/random'
import { goalOf } from './board'
import { createPicture } from './picture'
import { Pool } from './Pool'
import { createRound, RoundContext } from './round'

const styles = css`
  :scope {
    position: relative;
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 15rem) minmax(0, auto);
    justify-content: center;
    gap: clamp(1.5rem, 5vw, 4rem);
    box-sizing: border-box;
    height: 100%;
    padding: 1.25rem;
    background: #0f6b75;
    color: #eafff8;
    --veil: rgb(7 52 58 / 82%);
    --on-veil: #eafff8;
    --action: #ffd166;
    --on-action: #3d2a00;
  }
  .side {
    align-self: center;
  }
  h2 {
    margin: 0 0 1.75rem;
    font-size: clamp(2rem, 4vw, 3rem);
    line-height: 1;
    letter-spacing: -0.03em;
  }
  .side .moves {
    margin: 0;
    font-size: clamp(3.5rem, 8vw, 6rem);
    font-weight: 800;
    line-height: 0.9;
    letter-spacing: -0.04em;
  }
  .side p {
    margin: 0.35rem 0 0;
    font-size: 1.0625rem;
  }
  progress {
    display: block;
    width: 100%;
    height: 0.9rem;
    margin-top: 1.75rem;
    border: 0;
    border-radius: 999px;
    overflow: hidden;
    background: #0a4a52;
    appearance: none;
  }
  progress::-webkit-progress-bar {
    background: #0a4a52;
  }
  progress::-webkit-progress-value {
    background: #ffd166;
    border-radius: 999px;
    transition: inline-size 0.3s;
  }
  progress::-moz-progress-bar {
    background: #ffd166;
    border-radius: 999px;
  }
  .message {
    place-self: center;
    grid-column: 1 / -1;
  }
  @media (max-width: 44rem) {
    :scope {
      grid-template: auto minmax(0, 1fr) / minmax(0, 1fr);
      gap: 0.75rem;
      padding: 0.75rem;
    }
    .side {
      display: grid;
      grid-template-columns: auto auto 1fr;
      align-items: baseline;
      gap: 0 0.6rem;
    }
    h2 {
      grid-column: 1 / -1;
      margin: 0 0 0.25rem;
      font-size: 1.25rem;
    }
    .side .moves {
      font-size: 2.25rem;
    }
    .side .points {
      grid-area: 2 / 3;
      text-align: right;
    }
    progress {
      grid-column: 1 / -1;
      margin-top: 0.5rem;
    }
  }
`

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
