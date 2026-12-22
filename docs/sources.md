# Sources

A source describes the states of something once. Each state is a view that you place wherever the
layout needs it, as often as you like.

| Source | Its views | For |
|---|---|---|
| `each(read, key)` | `items`, `empty` | Lists |
| `when(read)` | `yes`, `no` | Conditions |
| `match(read, ...cases)` | one per case | One of several |
| `resource(input, load)` | `loading`, `refreshing`, `data`, `error` | Data that arrives later |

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

Typing in the filter does not load again: only the first function of `resource` decides that.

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
