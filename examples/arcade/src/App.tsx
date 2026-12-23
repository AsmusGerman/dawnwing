import { component } from 'dawnwing'
import { router } from 'dawnwing/router'
import { GamePage } from './GamePage'
import { plane, pool, routes, shift } from './games'
import { Home } from './home/Home'

export const App = component(() => {
  const pages = router(routes)
  return (
    <>
      <pages.home>
        <Home />
      </pages.home>
      <pages.plane>
        <GamePage game={plane} best="plane" />
      </pages.plane>
      <pages.pool>
        <GamePage game={pool} best="pool" />
      </pages.pool>
      <pages.shift>
        <GamePage game={shift} best="shift" />
      </pages.shift>
      <pages.notFound>
        <Home />
      </pages.notFound>
    </>
  )
})
