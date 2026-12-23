// Compare propagation only. Setup, DOM work, scheduling across ticks and disposal are excluded.
import * as dw from './dawnwing.mjs'
import * as solid from 'solid-js'
import * as preact from '@preact/signals-core'

if (solid.DEV) throw Error('This is the development build of Solid')

const engines = {
  Dawnwing(observe, build) {
    const source = dw.signal(0)
    const stop = dw.createScope(() => {
      const read = build(() => source.get(), fn => {
        const node = dw.computed(fn)
        return () => node.get()
      })
      dw.effect(() => observe(read()))
    })
    return { write(n) { source.set(n); dw.flush() }, stop }
  },
  Solid(observe, build) {
    return solid.createRoot(dispose => {
      const [source, write] = solid.createSignal(0)
      const read = build(source, fn => solid.createMemo(fn))
      solid.createRenderEffect(read, observe)
      solid.flush()
      return { write(n) { write(n); solid.flush() }, stop: dispose }
    })
  },
  Preact(observe, build) {
    const source = preact.signal(0)
    const read = build(() => source.value, fn => {
      const node = preact.computed(fn)
      return () => node.value
    })
    const stop = preact.effect(() => observe(read()))
    return { write(n) { source.value = n }, stop }
  },
  Vanilla(observe, build) {
    let source = 0
    const read = build(() => source, fn => fn)
    observe(read())
    return { write(n) { source = n; observe(read()) }, stop() {} }
  },
}

const workloads = {
  chain: {
    build(read, derive) {
      for (let i = 0; i < 100; i++) {
        const previous = read
        read = derive(() => previous() + 1)
      }
      return read
    },
    expected: n => n + 100,
  },
  fanout: {
    build(read, derive) {
      const nodes = Array.from({ length: 100 }, () => derive(() => read() + 1))
      return () => nodes.reduce((sum, node) => sum + node(), 0)
    },
    expected: n => (n + 1) * 100,
  },
}

function sample(engine, workload) {
  let value
  let calls = 0
  const graph = engine(n => { value = n; calls++ }, workload.build)
  try {
    if (value !== workload.expected(0) || calls !== 1) throw Error('Incorrect initial read')
    const start = performance.now()
    for (let i = 1; i <= 1000; i++) {
      graph.write(i)
      if (value !== workload.expected(i) || calls !== i + 1) throw Error('Incorrect propagation at ' + i)
    }
    return performance.now() - start // ms per 1,000 writes = µs per write
  } finally {
    graph.stop()
  }
}

console.log('Node ' + process.version + ', Solid 2.0.6, Preact Signals Core 1.15.0. Vanilla recomputes directly without subscriptions.')
console.log('\n| Workload | Engine | Median µs per synchronous write |')
console.log('| --- | --- | ---: |')
for (const [label, workload] of Object.entries(workloads)) {
  const names = Object.keys(engines)
  const results = new Map(names.map(name => [name, []]))
  for (let round = 0; round < 12; round++) {
    for (const name of names) {
      const duration = sample(engines[name], workload)
      if (round >= 4) results.get(name).push(duration)
    }
    names.push(names.shift())
  }
  for (const [name, times] of results) {
    times.sort((a, b) => a - b)
    console.log('| ' + label + ' | ' + name + ' | ' + ((times[3] + times[4]) / 2).toFixed(3) + ' |')
  }
}
