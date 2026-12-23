# Doctor

The doctor reads your code and finds mistakes that TypeScript cannot see: code that looks right, and
does nothing, stays frozen, or goes on forever.

```bash
npx dawnwing doctor          # everything in this folder
npx dawnwing doctor src      # only this
npx dawnwing doctor --fix    # repair what has one right answer
npx dawnwing doctor --json   # for other tools
```

It ends with code 1 if it finds something, so you can add it to CI.

**While you develop, you do not need to run it.** The Vite plugin shows the same problems when you save
a file. To turn that off: `dawnwing({ doctor: false })`.

## What it finds

### `forgotten-state`

A source describes all its states. This finds the ones you never show: the `error` of a `resource`, the
`failed` of a `boundary` or a `form`, a case of `when`, or a page of the `router`.

```tsx
const orders = resource(() => user.get().id, fetchOrders)
return <orders.data>{(data) => <List orders={data} />}</orders.data>
// If it fails, people see nothing at all. Add <orders.error>.
```

The cases of a `when` can be a list, a map or an enum, here or in another file of your project:

```tsx
import { Phase } from './phase' // enum Phase { Idle, Saving, Failed }

const screen = when(() => phase.get(), Phase)
return <><screen.Idle /><screen.Saving /></>
// "screen" has the case "Failed", but it is not shown anywhere.
```

If a case should show nothing, name only the ones that you want: `{ Idle: Phase.Idle }`.

It looks at one place at a time. If you hand a source to another component or a context, it cannot
know what happens there, and says nothing.

### `changed-in-place`

A signal only knows that something changed when it gets a new value.

```ts
tasks.get().push(task) // nothing updates
tasks.set([...tasks.get(), task]) // works
```

`--fix` repairs `push`, `unshift`, `sort`, `reverse` and `splice` where that is safe.

### `frozen-choice`

A component runs once, so an early `return` decides once and for all.

```tsx
if (!user.get()) return <Login /> // stays, even after logging in
return <>{user.get() ? <Account /> : <Login />}</> // follows the signal
```

### `frozen-value`

The same for a value that you calculate first and show later.

```tsx
const name = user.get().name // stays as it was
const name = computed(() => user.get().name) // follows; show it with {name.get()}
```

### `lost-scope`

`effect`, `onCleanup`, `inject` and similar functions belong to the component that is being set up.
After an `await`, in a listener or in a timer, there is none.

### `never-cleaned`

A timer, a listener on the page, or a connection that a component starts and nothing stops. It goes on
after the component is gone.

```ts
const timer = setInterval(tick, 1000)
onCleanup(() => clearInterval(timer))
```

### `computed-by-effect`

An effect that only fills another signal. `computed` does that with less code, and is never late.

### `index-as-key`

A list that uses the position as its key. If an item is added at the top, every row shows the state of
its neighbor.

### `repeated-styles`

`` css`…` `` inside a component. It runs again for each one on the page, and each new value adds a style
sheet that is never removed. Move it to the top of the file, and use a custom property for what changes:

```tsx
const styles = css`:scope { width: var(--size) }`
<div class={styles} style={{ '--size': `${size.get()}px` }} />
```

## If it is wrong, or you know better

Say so, and why:

```tsx
// doctor-ignore frozen-choice: the role never changes while the page is open
if (user.get().isAdmin) return <Admin />
```

If it complains about code that is fine, [please tell us](https://github.com/AsmusGerman/dawnwing/issues).
We would rather miss a mistake than have you stop listening.

## Inspect potential dependencies

Run `dawnwing doctor src --deps` to see which values each inline computed or effect callback reads.
For example, `const tax = computed(() => price.get() * rate.get())` produces a line like
`src/cart.ts:4 computed tax <- price, rate`. Add `--json` for the optional `dependencies` array.
Reports do not affect the exit code.

This static view includes both branches of a condition and deduplicates reads by source text.
It treats zero-argument `.get()` calls as potential reads, so unrelated getters can appear.
It skips nested functions and does not follow helper calls or named callback references.
