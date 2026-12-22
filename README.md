<div align="center">
  <img src="public/mascot.svg" alt="" width="120" />
  <h1>zyo</h1>
  <p><em>Describe your states once, place them anywhere.</em></p>
</div>

zyo is a small UI library built on signals. It has no virtual DOM: a change updates only the
DOM that reads it. Lists, conditions and async data all work the same way, as **views**.

> **Status:** being built, one stage at a time. Not published yet, and the API can still change.

## What works today

```tsx
import { component, each, mount, signal } from 'zyo'

interface Task {
  id: number
  title: string
}

const TaskRow = component<{ task: Task; onRemove: () => void }>(({ task, onRemove }) => (
  <li>
    {task.get().title} <button onClick={onRemove}>Remove</button>
  </li>
))

const App = component(() => {
  const tasks = signal<Task[]>([{ id: 1, title: 'Try zyo' }])
  const remove = (id: number) => tasks.set(tasks.get().filter((task) => task.id !== id))

  const list = each(() => tasks.get(), (task) => task.id)
  return (
    <section>
      <ul>
        <list.items>{(task) => <TaskRow task={task} onRemove={() => remove(task.get().id)} />}</list.items>
      </ul>
      <list.empty>Nothing to do</list.empty>
    </section>
  )
})

mount(App, document.body)
```

`each` is a *source*: it describes the states of a list once, and you place them anywhere. There are
also sources for conditions and async data, and you can write your own. See [docs/sources.md](docs/sources.md).

Add the compiler to Vite:

```ts
// vite.config.ts
import { defineConfig } from 'vite'
import { zyo } from 'zyo/vite'

export default defineConfig({ plugins: [zyo()] })
```

And to `tsconfig.json`: `"jsx": "preserve", "jsxImportSource": "zyo"`.

## Roadmap

| Stage | What it adds |
|---|---|
| 1. Foundation | Tooling, real-browser tests, signals |
| 2. Lifetimes | Scopes, effects, context |
| 3. Rendering | Components, JSX, `view` |
| 4. Sources | `each`, `when`, `match`, `resource`, `selector` |
| 5. Platform | Custom elements, scoped styles |
| 6. Real use | Example app, guides, benchmark in CI, package build |
| 7. Router | Built on views |

The reasoning behind the design is in [docs/design.md](docs/design.md).
To work on zyo, read [CONTRIBUTING.md](CONTRIBUTING.md).

## History

zyo grew out of [xzo](https://github.com/AsmusGerman/xzo). The first commits here are xzo's.
