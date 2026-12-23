import { component, css, each, signal } from 'dawnwing'

interface Task {
  id: number
  title: string
}

const styles = css`
  li {
    padding: 0.25rem 0;
  }
`

export const TaskList = component<{ heading: string }>(({ heading }) => {
  const tasks = signal<Task[]>([{ id: 1, title: 'Try Dawnwing' }])
  const list = each(() => tasks.get(), (task) => task.id)

  function remove(id: number): void {
    tasks.set(tasks.get().filter((task) => task.id !== id))
  }

  return (
    <section class={styles}>
      <h2>{heading.get()}</h2>
      <ul>
        <list.items>
          {(task) => (
            <li>
              {task.get().title} <button onClick={() => remove(task.get().id)}>Done</button>
            </li>
          )}
        </list.items>
      </ul>
      <list.empty>
        <p>Nothing left to do.</p>
      </list.empty>
    </section>
  )
})
