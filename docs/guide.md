# Guide

## Signals

A signal is a value that changes. Read it with `get()` and change it with `set()`.

```ts
import { computed, signal } from 'dawnwing'

const price = signal(10)
const quantity = signal(2)
const total = computed(() => price.get() * quantity.get())

total.get() // 20
quantity.set(3)
total.get() // 30
```

Whatever reads a signal inside a `computed`, an `effect` or a tag follows it.

**Set a new value, do not change the old one.** Dawnwing compares values to know if something changed:

```ts
tasks.set([...tasks.get(), task]) // works
tasks.get().push(task) // nothing updates: it is still the same array
```

**The page updates a moment later.** Several changes in a row cause one update. If you need the
result right away, for example to measure an element, call `flush()` first.

## Components

A component is a function that runs **once** and returns tags. After that, only what reads a signal
updates.

```tsx
import { component, signal } from 'dawnwing'

const Counter = component<{ start: number; onChange?: (count: number) => void }>(({ start, onChange }) => {
  const count = signal(start.get())

  function add() {
    count.set(count.get() + 1)
    onChange?.(count.get())
  }

  return <button onClick={add}>{count.get()}</button>
})
```

- **Props are signals:** `start.get()`. You can destructure them.
- **Functions named `on…` and `children`** are passed as they are.
- **Attributes take values:** `title={name.get()}`, not `title={name}`. TypeScript tells you.

**Because it runs once, do not choose with an early `if`:**

```tsx
// The answer never changes, even if the user logs in later.
if (!user.get()) return <Login />
return <Account />
```

```tsx
// This follows the signal.
return <>{user.get() ? <Account /> : <Login />}</>
```

Use the source `when` if you need the value inside: it passes you one that is never null. See the
[guide to sources](sources.md).

## Effects and cleanup

An effect does something outside of the page's tags when a signal changes:

```ts
effect(() => {
  document.title = `${count.get()} tasks`
})
```

`onCleanup` undoes something when the component goes away, or before the effect runs again:

```ts
effect(() => {
  const socket = connect(room.get())
  onCleanup(() => socket.close())
})
```

`onMount` runs once the component is in the page: `onMount(() => input.focus())`.

**Do not use an effect to calculate a value.** That is what `computed` is for.

## Reuse logic

Logic without tags is a plain function. Call it in a component, and it is cleaned up with it:

```ts
function windowWidth() {
  const width = signal(innerWidth)
  const update = () => width.set(innerWidth)
  addEventListener('resize', update)
  onCleanup(() => removeEventListener('resize', update))
  return width
}
```

Call `effect`, `onCleanup`, `onMount`, `inject` and such functions directly in a component. After an
`await` or in an event handler, Dawnwing no longer knows which component you mean, and tells you so.

## Context

Context passes a value to everything below a component, without handing it down by hand.

```tsx
const ThemeContext = createContext<'light' | 'dark'>('theme')

const App = component(() => {
  provide(ThemeContext, 'dark')
  return <Page />
})

const Page = component(() => <main class={inject(ThemeContext)}>…</main>)
```

Provide a signal if the value can change. The [shop example](../examples/shop) shares its cart this
way.
