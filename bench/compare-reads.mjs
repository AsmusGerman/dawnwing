// bun bench/compare-reads.mjs .base with a checkout under the current workspace.
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

async function load(path) {
  const file = name => pathToFileURL(resolve(path, 'src/signals', name + '.ts')).href
  const { signal, Reaction } = await import(file('signals'))
  const { flush } = await import(file('queue'))
  return { signal, Reaction, flush }
}

function trial({ signal, Reaction, flush }, width) {
  const input = signal(0)
  const sources = Array.from({ length: width }, (_, i) => i ? signal(0) : input)
  const reads = Array.from({ length: 100 }, (_, i) => sources[i % width])
  let sum = 0
  const reaction = new Reaction({
    react() {
      sum = 0
      for (const source of reads) sum += source.get()
    },
    fail(error) { throw error },
  })
  reaction.start()
  try {
    const start = performance.now()
    for (let i = 1; i <= 5000; i++) {
      input.set(i)
      flush()
      if (sum !== i * (100 / width)) throw Error('Incorrect read at ' + i)
    }
    return (performance.now() - start) / 5
  } finally {
    reaction.stop()
  }
}

const engines = [await load(process.argv[2]), await load('.')]
console.log('| 100 reads per update | Base µs | PR µs |')
console.log('| --- | ---: | ---: |')
for (const width of [1, 100]) {
  const results = [[], []]
  for (let round = 0; round < 20; round++) {
    for (const index of [round % 2, 1 - round % 2]) {
      const elapsed = trial(engines[index], width)
      if (round >= 4) results[index].push(elapsed)
    }
  }
  const numbers = results.map(times => {
    times.sort((a, b) => a - b)
    return ((times[7] + times[8]) / 2).toFixed(3)
  })
  console.log('| ' + width + ' distinct | ' + numbers.join(' | ') + ' |')
}
