<div align="center">
  <img src="public/mascot.svg" alt="The Dawnwing dragon" width="140" />
  <h1>Dawnwing</h1>
  <p><strong>Describe your states once, place them anywhere.</strong></p>
</div>

Dawnwing is a small UI library for TypeScript, built on signals. There is no virtual DOM: when a value
changes, only the parts of the page that read it update. A small widget needs about 4 kB of it, and all of
it is about 9 kB, compressed.

What makes it different is the **source**. A list can be full or empty. Data can be loading, ready or
broken. You describe those states once, and place each one wherever your layout needs it:

```tsx
import { component, mount, resource } from 'dawnwing'

interface User {
  id: number
  name: string
}

async function fetchUsers(url: string, { signal }: { signal: AbortSignal }): Promise<User[]> {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`The server answered ${response.status}`)
  return response.json()
}

const App = component(() => {
  const users = resource(() => '/api/users', fetchUsers)

  return (
    <main>
      <header>
        <h1>Users</h1>
        <users.refreshing>Updating…</users.refreshing>
        <button onClick={users.refetch}>Refresh</button>
      </header>

      <users.loading>Loading…</users.loading>
      <users.data>{(list) => <p>{list.get().length} people</p>}</users.data>
      <users.error>{(error) => <p role="alert">{error.get().message}</p>}</users.error>
    </main>
  )
})

mount(App, document.body)
```

Refreshing cancels the request before it, keeps the old data on screen, and ignores late answers.
You did not write any of that.

> **Status: alpha.** It is tested in Chromium, Firefox and WebKit, but its API can still change between
> versions. Try it, and [tell us what gets in your way](https://github.com/AsmusGerman/dawnwing/issues).

## Sources

| Source | Its states | For |
|---|---|---|
| `each` | `items`, `empty` | Lists |
| `when` | `yes` and `no`, or one per case | Conditions, or one of several |
| `resource` | `loading`, `refreshing`, `data`, `error` | Data that arrives later |
| `boundary` | `content`, `failed` | A part that may break |

The [router](docs/router.md) and [forms](docs/forms.md) are sources too: their states are your pages, and
whether a form was sent.

They are all built on one function, `view`, and so are the ones you write yourself.
The [guide to sources](docs/sources.md) shows how.

## Choose what to show

`when` asks yes or no. With a second argument, it shows one of several:

```tsx
type Upload =
  | { type: 'waiting' }
  | { type: 'sending'; percent: number }
  | { type: 'broken'; reason: string }

const upload = signal<Upload>({ type: 'waiting' })
const step = when(() => upload.get(), 'type')

<step.waiting>Choose a file</step.waiting>
<step.sending>{(now) => <progress max="100" value={now.get().percent} />}</step.sending>
<step.broken>{(problem) => <p role="alert">{problem.get().reason}</p>}</step.broken>
```

Each view gets its own kind of data, so TypeScript knows that `percent` is there. It also takes a list of
values or an enum: see [Choose with `when`](docs/sources.md#choose-with-when).

## Components

A component is a function that runs once. Its props are signals, so they stay current even when you
destructure them.

```tsx
import { component, each, signal } from 'dawnwing'

interface Task {
  id: number
  title: string
}

const TaskRow = component<{ task: Task; onRemove: () => void }>(({ task, onRemove }) => (
  <li>
    {task.get().title} <button onClick={onRemove}>Remove</button>
  </li>
))

export const TaskList = component(() => {
  const tasks = signal<Task[]>([{ id: 1, title: 'Try dawnwing' }])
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
```

## Reusable logic

Logic without UI is a plain function. It cleans up after itself, together with the component that
uses it.

```ts
import { onCleanup, signal, type ReadonlySignal } from 'dawnwing'

export function secondsSinceStart(): ReadonlySignal<number> {
  const seconds = signal(0)
  const timer = setInterval(() => seconds.set(seconds.get() + 1), 1000)
  onCleanup(() => clearInterval(timer))
  return seconds
}
```

To share a value with everything below a component, use `createContext`, `provide` and `inject`.

## In any page

A component can become an HTML element, for a page made with Laravel, WordPress or anything else:

```tsx
defineElement('task-list', TaskList)
```

```html
<task-list></task-list>
```

With `css`, or a `.css` file imported with `?scoped`, styles apply to that component only. See
[Styles](docs/styles.md) and [Use Dawnwing in any page](docs/elements.md).

## A doctor for your code

```bash
npx dawnwing doctor
```

It finds what TypeScript cannot, such as a request whose error you never show:

```text
src/Orders.tsx:12:18  forgotten-state
  "orders" can fail, but its error is not shown anywhere.
```

Or a member of an enum that you forgot:

```text
src/Editor.tsx:9:17  forgotten-state
  "screen" has the case "Failed", but it is not shown anywhere.
```

You see the same while you develop, in the output of Vite. All checks are in
[the doctor's guide](docs/doctor.md). To see why an effect ran, and what it read, there is
[`dawnwing/debug`](docs/debug.md).

## How fast is it?

Close to plain JavaScript, because only what changed is touched. Less is better:

| 500 elements, in ms | Show all | Change 50 | Remove all |
|---|---:|---:|---:|
| Plain JavaScript | 0.31 | 0.009 | 0.040 |
| **Dawnwing** | **0.39** | **0.012** | **0.050** |
| Solid 2.0.6 | 0.50 | 0.021 | 0.060 |
| Preact 11.3.0 | 0.71 | 0.146 | 0.115 |

| Only signals, in µs per change | 100 in a row | 100 side by side |
|---|---:|---:|
| Preact Signals 1.15.0 | 5.5 | 5.5 |
| **Dawnwing** | **5.8** | **6.5** |
| Solid 2.0.6 | 21.9 | 24.9 |

And a table of 1,000 rows, each a component with several cells:

| Create | Update every 10th row | Swap two rows | Select a row | Remove all |
|---:|---:|---:|---:|---:|
| 3.4 ms | 0.15 ms | 0.11 ms | 0.11 ms | 0.54 ms |

**What this does not say:** these are small tests that we wrote ourselves, and they leave out the time that
the browser needs to draw. The older Solid 1.9.9 shows the 500 elements a little faster than Dawnwing, in
0.36 ms. For your page, measure your page.

Measured on 23 December 2026 with production builds, in Chromium 159 and Node 22, on a shared server with
two cores of an Intel Xeon at 2.1 GHz. The first two tables are the median of three runs. To repeat them:
`bun bench/compare-dom.mjs`, `bash bench/compare-signals.sh` and `bun run bench --base <folder>`, where the
folder has another version to compare with.

## Start a project

```bash
npm create dawnwing@alpha
```

It asks whether you want an app, or a widget for a page that you already have. Both start with TypeScript,
the doctor, and [a layout that can grow](docs/structure.md).

## Add it to a project

```bash
npm install dawnwing@alpha
npm install --save-dev vite typescript
```

Dawnwing compiles JSX with a Vite plugin:

```ts
// vite.config.ts
import { defineConfig } from 'vite'
import { dawnwing } from 'dawnwing/vite'

export default defineConfig({ plugins: [dawnwing()] })
```

And in `tsconfig.json`, under `compilerOptions`:

```json
{
  "jsx": "preserve",
  "jsxImportSource": "dawnwing"
}
```

## What comes next

Feedback on the alpha comes first, because it decides the order of the rest. See the
[roadmap](docs/roadmap.md).

## Learn more

- [Guide](docs/guide.md): signals, components, cleanup and context
- [Guide to sources](docs/sources.md)
- [Router](docs/router.md)
- [Forms](docs/forms.md)
- [Styles](docs/styles.md): in the code or in a file
- [How to lay out a project](docs/structure.md)
- [Doctor](docs/doctor.md)
- [Debug an effect](docs/debug.md)
- [Use Dawnwing in any page](docs/elements.md)
- Examples, which you start with `bun run example shop`, or another name:
  - [shop](examples/shop): pages, search, a cart and a checkout form
  - [annual-report](examples/annual-report): a spreadsheet with formulas and undo, and a report whose text
    and charts follow each cell
  - [earthquakes](examples/earthquakes): a map that is always up to date, with data from USGS and Leaflet
  - [arcade](examples/arcade): three games, each with its own library: Phaser, PixiJS and three.js. The
    library draws what moves, and Dawnwing does the rest: scores, menus, sounds, and cleaning up
  To see them all with their code next to them, start the site with `bun run site`
- [Design](docs/design.md): the ideas behind Dawnwing, and why it is the way it is
- [Contributing](CONTRIBUTING.md)

Dawnwing is the new version of [xzo](https://github.com/AsmusGerman/xzo), rebuilt from the ground up with
the same goal: UI that stays close to the browser. Its history is part of this repository.

[MIT](LICENSE)
