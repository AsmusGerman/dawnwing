# Inspect one effect

Import `traceEffect` from `dawnwing/debug` and use it in place of `effect` inside a component or scope.

```ts
traceEffect(() => renderTotal(total.get()), event => {
  if (event.type === 'run') console.log('reads total', event.dependencies.includes(total))
  else console.log(event.type)
})
```

An invalidation is reported at flush time and can combine several writes. An unchanged computed can suppress the subsequent run.
Each successful run reports its direct dependencies in read order after stale links are removed. Compare by identity only.
Avoid storing the events indefinitely because dependency references keep objects alive.
Disposal follows the enclosing scope. Reporter reads are untracked. Keep the reporter free of writes.

## Visualize the current graph

Pass a run event to `dependencyDiagram` inside the reporter and paste the returned text into a Mermaid code block.

```ts
import { signal, computed, createScope } from 'dawnwing'
import { dependencyDiagram, traceEffect } from 'dawnwing/debug'

const price = signal(10)
const tax = computed(() => price.get() * 0.2)
const names = new Map<object, string>([[price, 'price'], [tax, 'tax']])
const stop = createScope(() => traceEffect(() => tax.get(), event => {
  if (event.type === 'run') console.log(dependencyDiagram(event, names))
}))
stop()
```

```mermaid
flowchart LR
  n1["price"] --> n0["tax"]
  n0 --> effect["Effect"]
```

Arrows point from a source to its reader. Only active links in the current library copy are visible.
The helper follows local computed dependencies, treats relays as leaves and never includes values.
Keep the returned string for comparison. Node IDs are local to each snapshot.
