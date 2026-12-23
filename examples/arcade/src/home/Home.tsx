import { component, each } from 'dawnwing'
import { plane, pool, routes, shift, type Game } from '../games'
import { PlanePicture, PoolPicture, ShiftPicture } from './pictures'
import { bestOf } from '../shared/best.store'
import styles from './Home.css?scoped'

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
