import { boundary, component, css, resource } from 'dawnwing'
import { routes, type Game } from './games'
import { bestOf } from './shared/best'
import { isSoundOn } from './shared/sound'

const styles = css`
  :scope {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    height: 100dvh;
    background: #0b2f3f;
    color: #eaf6fb;
  }
  header {
    display: flex;
    align-items: center;
    gap: 1.25rem;
    padding: 0.4rem 1rem;
  }
  h1 {
    margin: 0 auto 0 0;
    font-size: 1.0625rem;
  }
  p {
    margin: 0;
  }
  a,
  button {
    border: 0;
    padding: 0.5rem 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    text-decoration: underline;
    text-decoration-color: #5c8ba0;
    text-underline-offset: 0.25em;
  }
  a:focus-visible,
  button:focus-visible {
    outline: 3px solid #ffd166;
    outline-offset: 2px;
    border-radius: 4px;
  }
  .stage {
    min-height: 0;
  }
  .message {
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 0.5rem;
    height: 100%;
    padding: 1rem;
    text-align: center;
  }
`

/** The frame around each game. It loads the game, and says so when something is wrong. */
export const GamePage = component<{ game: Game; best: string }>(({ game, best }) => {
  const loaded = resource(
    () => game.get(),
    (it) => it.load(),
  )
  const stage = boundary()
  const record = bestOf(best.get())

  return (
    <main class={styles}>
      <header>
        <a href={routes.home()}>All games</a>
        <h1>{game.get().name}</h1>
        <p>Best: {record.score.get()}</p>
        <button type="button" aria-pressed={isSoundOn.get()} onClick={() => isSoundOn.set(!isSoundOn.get())}>
          {isSoundOn.get() ? 'Sound is on' : 'Sound is off'}
        </button>
      </header>
      <div class="stage">
        <loaded.loading>
          <p class="message" role="status">
            Loading {game.get().name}…
          </p>
        </loaded.loading>
        <loaded.error>
          <div class="message" role="alert">
            <p>{game.get().name} did not load. Check your connection.</p>
            <button type="button" onClick={loaded.refetch}>
              Try again
            </button>
          </div>
        </loaded.error>
        <loaded.data>
          {(module) => {
            const Play = module.get().default
            return (
              <>
                <stage.content>
                  <Play />
                </stage.content>
                <stage.failed>
                  {(error) => (
                    <div class="message" role="alert">
                      <p>
                        {game.get().name} had to stop: {error.get().message}
                      </p>
                      <button type="button" onClick={stage.retry}>
                        Start again
                      </button>
                    </div>
                  )}
                </stage.failed>
              </>
            )
          }}
        </loaded.data>
      </div>
    </main>
  )
})
