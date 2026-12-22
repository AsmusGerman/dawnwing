import { expect, expectTypeOf, test } from 'vitest'
import { createContext, createScope, effect, flush, inject, provide, signal } from '../../src'

const Theme = createContext<'light' | 'dark'>('theme')

test('the nearest provider wins, and siblings are not affected', () => {
  const seen: string[] = []
  createScope(() => {
    provide(Theme, 'light')
    createScope(() => {
      provide(Theme, 'dark')
      createScope(() => void seen.push(inject(Theme)))
    })
    createScope(() => void seen.push(inject(Theme)))
  })
  expect(seen).toEqual(['dark', 'light'])
})

test('works inside effects, also when they run again', () => {
  const count = signal(0)
  const seen: string[] = []
  createScope(() => {
    provide(Theme, 'dark')
    effect(() => void seen.push(`${inject(Theme)} ${count.get()}`))
  })
  count.set(1)
  flush()
  expect(seen).toEqual(['dark 0', 'dark 1'])
})

test('undefined is a value like any other', () => {
  const Optional = createContext<string | undefined>('optional')
  createScope(() => {
    provide(Optional, undefined)
    expect(inject(Optional)).toBeUndefined()
  })
})

test('is typed, and names what is missing', () => {
  createScope(() => {
    expect(() => inject(Theme)).toThrow('Nothing provides the context "theme"')
    // @ts-expect-error not a theme
    provide(Theme, 'blue')
    expectTypeOf(inject(Theme)).toEqualTypeOf<'light' | 'dark'>()
  })
})
