import { expect, test } from 'vitest'
import { each, flush, resource, signal, type Resource } from '../../src'
import { render } from '../helpers'

/** A load whose answers the test decides. */
function createServer() {
  const requests: { input: unknown; signal: AbortSignal; answer(value: string): void; fail(error: unknown): void }[] = []
  const load = (input: unknown, { signal }: { signal: AbortSignal }) =>
    new Promise<string>((answer, fail) => requests.push({ input, signal, answer, fail }))
  return { requests, load }
}

const settle = async () => {
  await new Promise((resolve) => setTimeout(resolve))
  flush()
}

function showStates(create: () => Resource<string>) {
  let source!: Resource<string>
  const result = render(() => {
    source = create()
    return [
      <source.loading>loading</source.loading>,
      <source.refreshing>refreshing </source.refreshing>,
      <source.data>{(data) => data.get()}</source.data>,
      <source.error>{(error) => ` error: ${error.get().message}`}</source.error>,
    ]
  })
  flush()
  return { ...result, source: () => source }
}

test('goes through its states, and keeps old data while it loads again', async () => {
  const { requests, load } = createServer()
  const id = signal(1)
  const { text, source } = showStates(() => resource(() => id.get(), load))
  expect(text()).toBe('loading')

  requests[0]!.answer('one')
  await settle()
  expect(text()).toBe('one')

  id.set(2)
  flush()
  expect(text()).toBe('refreshing one')
  requests[1]!.fail(new Error('offline'))
  await settle()
  expect(text()).toBe('one error: offline')

  source().refetch()
  flush()
  expect(text()).toBe('refreshing one')
  requests[2]!.answer('two')
  await settle()
  expect(text()).toBe('two')
  expect(source().latest()).toBe('two')
  expect(requests.map((request) => request.input)).toEqual([1, 2, 2])
})

test('loads once, even when the data is a new object each time', async () => {
  let loads = 0
  render(() => {
    const data = resource(() => 1, async () => (loads++, { id: 1 }))
    return <data.data>{(it) => it.get().id}</data.data>
  })
  for (let i = 0; i < 10; i++) await settle()
  expect(loads).toBe(1)
})

test('cancels a load that is out of date, and ignores a late answer', async () => {
  const { requests, load } = createServer()
  const id = signal(1)
  const { text, unmount } = showStates(() => resource(() => id.get(), load))
  id.set(2)
  flush()
  expect(requests.map((request) => request.signal.aborted)).toEqual([true, false])
  requests[1]!.answer('new')
  requests[0]!.answer('old')
  await settle()
  expect(text()).toBe('new')
  id.set(3)
  flush()
  unmount()
  expect(requests[2]!.signal.aborted).toBe(true)
})

test('waits while there is no input', async () => {
  const { requests, load } = createServer()
  const id = signal<number | undefined>(undefined)
  const { text } = showStates(() => resource(() => id.get(), load))
  expect([text(), requests.length]).toEqual(['', 0])
  id.set(1)
  flush()
  requests[0]!.answer('data')
  await settle()
  expect(text()).toBe('data')
  id.set(undefined)
  flush()
  expect(text()).toBe('')
})

test('handles a load that throws at once, or rejects with something odd', async () => {
  const { text } = showStates(() =>
    resource(() => 1, () => {
      throw 'plain text'
    }),
  )
  await settle()
  expect(text()).toBe(' error: plain text')
})

test('only its input makes it load again', async () => {
  const other = signal(0)
  let loads = 0
  render(() => {
    const data = resource(() => 1, async () => (loads++, other.get()))
    return <data.data>{(it) => it.get()}</data.data>
  })
  other.set(1)
  await settle()
  expect(loads).toBe(1)
})

test('feeds a list, which can be filtered without loading again', async () => {
  const query = signal('')
  let loads = 0
  const { text } = render(() => {
    const products = resource(() => 1, async () => (loads++, ['apple', 'bread']))
    const found = each(() => (products.latest() ?? []).filter((name) => name.includes(query.get())), (name) => name)
    return (
      <products.data>
        <found.items>{(name) => <i>{name.get()} </i>}</found.items>
        <found.empty>no match</found.empty>
      </products.data>
    )
  })
  await settle()
  expect(text()).toBe('apple bread ')
  query.set('app')
  flush()
  expect(text()).toBe('apple ')
  query.set('zzz')
  flush()
  expect(text()).toBe('no match')
  expect(loads).toBe(1)
})

test('does not load again when its input stays the same', async () => {
  const user = signal({ id: 1, name: 'Ana' })
  const { requests, load } = createServer()
  const { source } = showStates(() => resource(() => user.get().id, load))
  user.set({ id: 1, name: 'Beto' })
  flush()
  expect(requests.length).toBe(1)
  source().refetch()
  flush()
  user.set({ id: 2, name: 'Caro' })
  flush()
  expect(requests.map((request) => request.input)).toEqual([1, 1, 2])
})
