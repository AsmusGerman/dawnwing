<div align="center">
  <img src="public/mascot.svg" alt="" width="120" />
  <h1>zyo</h1>
  <p><em>Describe your states once, place them anywhere.</em></p>
</div>

zyo is a small UI library built on signals. It has no virtual DOM: a change updates only the
DOM that reads it. Lists, conditions and async data all work the same way, as **views**.

> **Status:** being built, one stage at a time. Not published yet, and the API can still change.

## What works today

```ts
import { computed, createScope, effect, onCleanup, signal } from 'zyo'

const seconds = signal(0)
const label = computed(() => `${seconds.get()}s`)

const stop = createScope(() => {
  const timer = setInterval(() => seconds.set(seconds.get() + 1), 1000)
  onCleanup(() => clearInterval(timer))

  effect(() => {
    document.title = label.get()
  })
})

stop() // ends the timer and the effect
```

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
