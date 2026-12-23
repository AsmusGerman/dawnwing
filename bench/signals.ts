/** bun bench/signals.ts — compare medians on the same host and Bun version. */
import { computed, Reaction, signal, type ReadonlySignal } from '../src/signals/signals'
import { flush } from '../src/signals/queue'

const width = 100
const iterations = 1000

function measure(name: string, read: () => number, write: (n: number) => void, expected: (n: number) => number) {
  let value = 0
  let runs = 0
  const observer = new Reaction({
    react() {
      value = read()
      runs++
    },
    fail(error) { throw error },
  })
  observer.start()
  const samples: number[] = []
  try {
    for (let round = 0; round < 9; round++) {
      const start = performance.now()
      for (let i = 1; i <= iterations; i++) {
        write(i)
        flush()
        if (value !== expected(i)) throw new Error(`${name} returned ${value} at ${i}`)
      }
      if (round >= 2) samples.push(performance.now() - start)
    }
    if (runs !== iterations * 9 + 1) throw new Error(`${name} ran ${runs} times`)
    const median = samples.sort((a, b) => a - b)[3]!
    console.log(`| ${name} | ${(median * 1000 / iterations).toFixed(2)} |`)
  } finally {
    observer.stop()
  }
}

console.log('| 100-node workload | Median µs per write and flush |')
console.log('| --- | ---: |')
const root = signal(0)
let chain: ReadonlySignal<number> = root
for (let i = 0; i < width; i++) {
  const parent = chain
  chain = computed(() => parent.get() + 1)
}
measure('Chain', () => chain.get(), n => root.set(n), n => n + width)

const source = signal(0)
const branches = Array.from({ length: width }, () => computed(() => source.get() + 1))
measure('Fan out and sum', () => branches.reduce((sum, node) => sum + node.get(), 0),
  n => source.set(n), n => (n + 1) * width)

const choice = signal(0)
const inputs = Array.from({ length: width }, (_, index) => signal(index))
const active = computed(() => inputs[choice.get()]!.get())
measure('Switch dependency', () => active.get(), n => choice.set(n % width), n => n % width)

const repeated = signal(0)
measure('Repeated reads (one source)', () => {
  let total = 0
  for (let i = 0; i < width; i++) total += repeated.get()
  return total
}, n => repeated.set(n), n => n * width)
