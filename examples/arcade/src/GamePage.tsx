import { boundary, component, resource } from 'dawnwing'
import { routes, type Game } from './games'
import { bestOf } from './shared/best.store'
import { isSoundOn } from './shared/sound'
import styles from './GamePage.css?scoped'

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
