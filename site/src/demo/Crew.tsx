import { component, each, resource } from 'dawnwing'
import { fetchCrew } from './crew.api'
import type { Answer } from './demo.model'

export const Crew = component<{ answer: Answer }>(({ answer }) => {
  const crew = resource(() => answer.get(), fetchCrew)
  const people = each(() => crew.latest() ?? [], (person) => person.id)

  return (
    <>
      <header>
        <h3>Crew</h3>
        <crew.data>{(list) => <b>{list.get().length}</b>}</crew.data>
      </header>

      <crew.loading>
        <p>Calling the tower…</p>
      </crew.loading>

      <crew.data>
        <ul>
          <people.items>
            {(person) => <li>{person.get().name}, {person.get().job}</li>}
          </people.items>
        </ul>
        <people.empty>
          <p>Nobody is on board yet.</p>
        </people.empty>
      </crew.data>

      <crew.error>
        {(error) => <p role="alert">{error.get().message}.</p>}
      </crew.error>
    </>
  )
})
