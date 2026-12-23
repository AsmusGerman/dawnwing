import { component, css, each } from 'dawnwing'
import { plane, pool, routes, shift, type Game } from './games'
import { PlanePicture, PoolPicture, ShiftPicture } from './pictures'
import { bestOf } from './shared/best'

const styles = css`
  :scope {
    display: flex;
    height: 100dvh;
  }
  a {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    overflow: hidden;
    color: var(--ink);
    text-decoration: none;
    transition: flex-grow 0.35s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  a:hover,
  a:focus-visible {
    flex-grow: 1.35;
  }
  a:focus-visible {
    outline: 4px solid #ffd166;
    outline-offset: -8px;
  }
  .plane {
    --ink: #0d3a57;
    background: #9ed8f5;
  }
  .pool {
    --ink: #eafff8;
    background: #0f6b75;
  }
  .shift {
    --ink: #ffe9b8;
    background: #2a2140;
  }
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .words {
    position: relative;
    padding: clamp(1.25rem, 3vw, 2.5rem);
    max-width: 21rem;
  }
  h2 {
    margin: 0;
    font-size: clamp(2rem, 4.6vw, 4rem);
    font-weight: 800;
    line-height: 0.95;
    letter-spacing: -0.035em;
  }
  p {
    margin: 0.9rem 0 0;
    font-size: 1.0625rem;
    line-height: 1.45;
  }
  @media (max-width: 48rem) {
    :scope {
      flex-direction: column;
      height: auto;
      min-height: 100dvh;
    }
    a {
      min-height: 15rem;
    }
    /* Next to the words instead of under them. */
    svg {
      left: auto;
      width: 40%;
    }
    .words {
      max-width: 60%;
      box-sizing: border-box;
      padding-right: 0.75rem;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    a {
      transition: none;
    }
  }
`

const doors: { id: 'plane' | 'pool' | 'shift'; game: Game; Picture: typeof PlanePicture }[] = [
  { id: 'plane', game: plane, Picture: PlanePicture },
  { id: 'pool', game: pool, Picture: PoolPicture },
  { id: 'shift', game: shift, Picture: ShiftPicture },
]

/** Three doors, each with a look into its own world. */
export const Home = component(() => {
  const all = each(
    () => doors,
    (door) => door.id,
  )
  return (
    <main class={styles}>
      <all.items>
        {(door) => {
          const { id, game, Picture } = door.get()
          const { score } = bestOf(id)
          return (
            <a class={id} href={routes[id]()}>
              <Picture />
              <div class="words">
                <h2>{game.name}</h2>
                <p>{game.about}</p>
                <p>
                  Drawn with {game.library}. {score.get() > 0 ? `Your best is ${score.get()}.` : ''}
                </p>
              </div>
            </a>
          )
        }}
      </all.items>
    </main>
  )
})
