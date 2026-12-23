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
