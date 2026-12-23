import { expect, expectTypeOf, test, vi } from 'vitest'
import { flush, onCleanup, signal, when, type ReadonlySignal, type Renderable } from '../../src'
import { render } from '../helpers'

type State =
  | { type: 'loading' }
  | { type: 'success'; data: string }
  | { type: 'error'; message: string }

test('a discriminated branch updates its payload in place and cleans up on exit', () => {
  const state = signal<State>({ type: 'loading' })
  const read = vi.fn(() => state.get())
  const cleanup = vi.fn()
  const screen = when(read, 'type')
  expect(screen.success).toBe(screen.success)
  expect(read).not.toHaveBeenCalled()
  const { text, find } = render(() => [
    <screen.loading>Waiting</screen.loading>,
    <screen.success>{(result) => {
      expectTypeOf(result).toEqualTypeOf<ReadonlySignal<{ type: 'success'; data: string }>>()
      onCleanup(cleanup)
      return <label><input />{result.get().data}</label>
    }}</screen.success>,
    <screen.error>{reason => <p>{reason.get().message}</p>}</screen.error>,
  ])
  expect(text()).toBe('Waiting')
  state.set({ type: 'success', data: 'one' })
  flush()
  const input = find('input')
  state.set({ type: 'success', data: 'two' })
  flush()
  expect(text()).toBe('two')
  expect(find('input')).toBe(input)
  expect(cleanup).not.toHaveBeenCalled()
  state.set({ type: 'error', message: 'offline' })
  flush()
  expect(text()).toBe('offline')
  expect(cleanup).toHaveBeenCalledTimes(1)
  expect(read).toHaveBeenCalledTimes(4)
})

test('otherwise gets only the remaining union members, even when mounted first', () => {
  const state = signal<State>({ type: 'loading' })
  const screen = when(() => state.get(), 'type', ['success'])
  const { text } = render(() => [
    <screen.otherwise>{rest => {
      expectTypeOf(rest).toEqualTypeOf<ReadonlySignal<Exclude<State, { type: 'success' }>>>()
      return <i>{rest.get().type}</i>
    }}</screen.otherwise>,
    <screen.success>{result => result.get().data}</screen.success>,
  ])
  expect(text()).toBe('loading')
  state.set({ type: 'error', message: 'offline' })
  flush()
  expect(text()).toBe('error')
  state.set({ type: 'success', data: 'ready' })
  flush()
  expect(text()).toBe('ready')
})

test('an exhaustive JSX record must include every tag', () => {
  const state = signal<State>({ type: 'loading' })
  const screen = when(() => state.get(), 'type')
  const { text } = render(() => {
    const cases = {
      loading: <screen.loading>Waiting</screen.loading>,
      success: <screen.success>{result => result.get().data}</screen.success>,
      error: <screen.error>{reason => reason.get().message}</screen.error>,
    } satisfies Record<keyof typeof screen, Renderable>
    return Object.values(cases)
  })
  expect(text()).toBe('Waiting')
  if (false) {
    // @ts-expect-error missing error case
    const missing: Record<keyof typeof screen, Renderable> = { success: null, loading: null }
    void missing
    // @ts-expect-error unknown discriminator
    when(() => state.get(), 'kind')
    // @ts-expect-error unknown tag
    void screen.missing
    // @ts-expect-error invalid handled tag
    when(() => state.get(), 'type', ['missing'])
    // @ts-expect-error success payload is not available on error
    void <screen.error>{reason => reason.get().data}</screen.error>
  }
})

test('prototype names work as tags without exposing thenable behavior', async () => {
  const state = signal<{ kind: 'constructor' } | { kind: 'normal' }>({ kind: 'constructor' })
  const screen = when(() => state.get(), 'kind')
  expect(await Promise.resolve(screen)).toBe(screen)
  const { text } = render(() => <screen.constructor>special</screen.constructor>)
  expect(text()).toBe('special')
})
