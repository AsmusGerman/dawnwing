import { component, inject, when } from 'dawnwing'
import { StoreContext } from '../quakes/quakes.store'
import { Details } from './Details'
import { QuakeList } from './QuakeList'
import { Summary } from './Summary'

/** One earthquake in detail, or if none is chosen, all of them in short. Below it, the list. */
export const Side = component(() => {
  const store = inject(StoreContext)
  const chosen = when(() => store.selected.get())
  return (
    <>
      <chosen.yes>{(quake) => <Details quake={quake} />}</chosen.yes>
      <chosen.no>
        <Summary />
      </chosen.no>
      <QuakeList />
    </>
  )
})
