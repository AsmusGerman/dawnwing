# Sources

A source describes the states of something once. Each state is a view that you place wherever the
layout needs it, as often as you like.

| Source | Its views | For |
|---|---|---|
| `each(read, key)` | `items`, `empty` | Lists |
| `when(read)` | `yes`, `no` | Conditions |
| `when(read, cases)` | one per case | [One of several](#choose-with-when) |
| `resource(input, load)` | `loading`, `refreshing`, `data`, `error` | Data that arrives later |
| `boundary()` | `content`, `failed` | A part of the page that may break |
| [`form(initial, send)`](forms.md) | `open`, `sending`, `sent`, `failed` | What people fill in |
| [`router(routes)`](router.md) | one per page | The pages of an app |

They combine, because each one is just functions and views:

```tsx
const query = signal('')
const products = resource(() => category.get(), fetchProducts)
const found = each(
  () => (products.latest() ?? []).filter((product) => product.name.includes(query.get())),
  (product) => product.id,
)

<products.loading><Spinner /></products.loading>
<products.error>{(error) => <p role="alert">{error.get().message}</p>}</products.error>
<products.data>
  <found.items>{(product) => <ProductCard product={product} />}</found.items>
  <found.empty>Nothing matches</found.empty>
</products.data>
```

Typing in the filter does not load again: only the first function of `resource` decides that, and only
when what it returns is different. To load again with the same input, call `refetch()`.

## Choose with `when`

Alone, `when` asks yes or no. A second argument says what the cases are.

| You have | Write | You get |
|---|---|---|
| Something that may be there | `when(() => user.get())` | `yes`, with the value, and `no` |
| One of several texts | `when(() => tab.get(), ['info', 'reviews'])` | `info`, `reviews`, `otherwise` |
| An enum | `when(() => phase.get(), Phase)` | One view per member |
| Numbers, or texts that cannot be a tag | `when(() => status.get(), { Busy: 'in-progress' })` | One view per name |
| Several kinds of data | `when(() => state.get(), 'type')` | One view per kind, with its data |

A case without a view shows nothing. TypeScript only accepts cases that the value can have.

### Values

```tsx
const tab = when(() => current.get(), ['info', 'reviews'])

<tab.info><Info /></tab.info>
<tab.reviews><Reviews /></tab.reviews>
<tab.otherwise>{(name) => <p>There is no {name.get()} yet.</p>}</tab.otherwise>
```

### Enums

```tsx
enum Phase { Idle, Saving, Done }
const phase = signal(Phase.Idle)
const screen = when(() => phase.get(), Phase)

<screen.Idle><Editor /></screen.Idle>
<screen.Saving>Saving…</screen.Saving>
<screen.Done>Saved</screen.Done>
```

This needs a normal `enum`: a `const enum` is gone when the page runs. If two names have the same value,
both are shown.

### Kinds of data

When each kind of data has a text that says what it is, name that property. Each view gets its own kind
only, so TypeScript knows that `data` is there.

```tsx
type State =
  | { type: 'loading' }
  | { type: 'success'; data: Product[] }
  | { type: 'error'; message: string }

const state = signal<State>({ type: 'loading' })
const screen = when(() => state.get(), 'type')

<screen.loading><Spinner /></screen.loading>
<screen.success>{(result) => <Products items={result.get().data} />}</screen.success>
<screen.error>{(reason) => <Alert message={reason.get().message} />}</screen.error>
```

If only the data changes, the content stays and is updated.

To treat several kinds alike, name the others:

```tsx
const screen = when(() => state.get(), 'type', ['success'])

<screen.success>{(result) => <Products items={result.get().data} />}</screen.success>
<screen.otherwise>{(rest) => <p>{rest.get().type}</p>}</screen.otherwise>
```

The name `otherwise` is taken, so it cannot be one of your cases here. `then` cannot be a kind of data.

### Do not forget a case

The [doctor](doctor.md) warns when a case of a list, a map or an enum has no view. It reads your code but
not your types, so it cannot do that for kinds of data. There, TypeScript can:

```tsx
import type { Renderable } from 'dawnwing'

const branches = {
  loading: <screen.loading><Spinner /></screen.loading>,
  success: <screen.success>{(result) => <Products items={result.get().data} />}</screen.success>,
  error: <screen.error>{(reason) => <Alert message={reason.get().message} />}</screen.error>,
} satisfies Record<keyof typeof screen, Renderable>

return Object.values(branches)
```

A new kind in `State` is now an error here until you add it.

## When a part of the page breaks

An error in one component should not take the rest with it. Put the part that may break in a boundary:

```tsx
const chart = boundary()

<chart.content><Chart data={data.get()} /></chart.content>
<chart.failed>
  {(error) => (
    <p role="alert">
      The chart is not available. <button onClick={chart.retry}>Try again</button>
    </p>
  )}
</chart.failed>
```

If something in `content` fails, all of it is removed and cleaned up, and `failed` is shown. `retry`
creates the content again from the start.

- **It catches** errors in components, tags, effects and `onMount`, now and in later updates.
- **It does not catch** errors in event listeners, because the page is still intact then. Handle those
  where they happen. A request that fails is not an error of the page either: show the `error` of the
  `resource`.
- **You still hear about it.** Errors are written to the console, or sent where you want:
  `boundary({ onError: (error) => report(error) })`.
- Put `failed` next to `content`, not in it. If `failed` breaks too, the next boundary outside takes it.

An element made with `defineElement` often lives in a page that is not yours. A boundary around its
content lets it fail politely.

## Write your own

A source is a function that returns an object with views. `view` takes the items to show now: an
empty array shows nothing, one item shows its content once.

```tsx
import { onCleanup, signal, view } from 'dawnwing'

export function connection() {
  const isOnline = signal(navigator.onLine)
  const update = () => isOnline.set(navigator.onLine)
  addEventListener('online', update)
  addEventListener('offline', update)
  onCleanup(() => {
    removeEventListener('online', update)
    removeEventListener('offline', update)
  })

  return {
    up: view(() => (isOnline.get() ? [true] : [])),
    down: view(() => (isOnline.get() ? [] : [true])),
  }
}
```

```tsx
const network = connection()

<network.down>You are offline. Changes are saved on this device.</network.down>
```
