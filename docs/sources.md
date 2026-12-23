# Sources

A source describes the states of something once. Each state is a view that you place wherever the
layout needs it, as often as you like.

| Source | Its views | For |
|---|---|---|
| `each(read, key)` | `items`, `empty` | Lists |
| `when(read)` | `yes`, `no` | Conditions |
| `match(read, ...cases)` | one per case | One of several |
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

## Switch on a value

Keep `when(read)` for truthiness and `match(read, 'info', 'reviews')` for direct string keys.
Pass a string or numeric enum to `when` for named branches, including a zero-valued case.

```tsx
enum Phase { Idle, Saving, Done }
const phase = signal<Phase>(Phase.Idle)
const screen = when(() => phase.get(), Phase)

return <>
  <screen.Idle><Editor /></screen.Idle>
  <screen.Saving>Saving…</screen.Saving>
  <screen.Done>Saved</screen.Done>
</>
```

For a literal union, use a map such as `when(() => status.get(), { Ready: 'idle', Busy: 'in-progress' })`.
Render `<screen.Ready>` and `<screen.Busy>` with the corresponding result.
Cases compare by strict equality and share a computed read. Omitted values render nothing.
Give each branch a distinct value to show only one at a time. Aliases with the same value activate together.
Use a normal enum, since a const enum has no runtime object.
