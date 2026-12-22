import { describe, expect, test } from 'vitest'
import { createScope, effect, flush, onCleanup, signal } from '../../src'
import { captureReportedErrors } from '../helpers'

describe('scope', () => {
  test('runs cleanups once, latest first', () => {
    const log: string[] = []
    const dispose = createScope(() => {
      onCleanup(() => log.push('first'))
      onCleanup(() => log.push('second'))
    })
    dispose()
    dispose()
    expect(log).toEqual(['second', 'first'])
  })

  test.for([0, 1, 2])('a child that ended early (number %i) is not ended again', (index) => {
    const log: number[] = []
    const disposers: (() => void)[] = []
    const dispose = createScope(() => {
      for (let i = 0; i < 3; i++) disposers.push(createScope(() => onCleanup(() => log.push(i))))
    })
    disposers[index]!()
    expect(log).toEqual([index])
    dispose()
    expect(log.sort()).toEqual([0, 1, 2])
  })

  test('a failing cleanup does not stop the others', () => {
    const errors = captureReportedErrors()
    let cleaned = false
    createScope(() => {
      onCleanup(() => (cleaned = true))
      onCleanup(() => {
        throw new Error('bad cleanup')
      })
    })()
    expect(cleaned).toBe(true)
    expect(errors).toEqual(['bad cleanup'])
  })

  test('a failing setup cleans up what it had created', () => {
    const count = signal(0)
    let runs = 0
    const setup = () =>
      createScope(() => {
        effect(() => void (runs++, count.get()))
        throw new Error('setup failed')
      })
    expect(setup).toThrow('setup failed')
    count.set(1)
    flush()
    expect(runs).toBe(1)
  })

  test('explains what to do when called outside of setup', () => {
    expect(() => onCleanup(() => {})).toThrow('onCleanup() was called outside of setup')
    expect(() => effect(() => {})).toThrow('not after an await')
  })
})

describe('effect', () => {
  test('cleans up before it runs again, and when its scope ends', () => {
    const id = signal(1)
    const log: string[] = []
    const dispose = createScope(() => {
      effect(() => {
        const current = id.get()
        log.push(`open ${current}`)
        onCleanup(() => log.push(`close ${current}`))
      })
    })
    id.set(2)
    flush()
    dispose()
    id.set(3)
    flush()
    expect(log).toEqual(['open 1', 'close 1', 'open 2', 'close 2'])
  })

  test('nested effects do not pile up', () => {
    const outer = signal(0)
    const inner = signal(0)
    let runs = 0
    createScope(() => {
      effect(() => {
        outer.get()
        effect(() => void (runs++, inner.get()))
      })
    })
    for (let i = 1; i <= 20; i++) {
      outer.set(i)
      flush()
    }
    runs = 0
    inner.set(1)
    flush()
    expect(runs).toBe(1)
  })

  test('a parent that reruns disposes its child before the child does useless work', () => {
    const user = signal<{ name: string } | null>({ name: 'Ana' })
    const seen: string[] = []
    createScope(() => {
      effect(() => {
        if (user.get()) effect(() => void seen.push(user.get()!.name))
      })
    })
    user.set(null)
    flush()
    expect(seen).toEqual(['Ana'])
  })

  test('can end its own scope while running', () => {
    const count = signal(0)
    let runs = 0
    let dispose = () => {}
    dispose = createScope(() => {
      effect(() => {
        runs++
        if (count.get() === 1) dispose()
      })
    })
    for (const value of [1, 2, 3]) {
      count.set(value)
      flush()
    }
    expect(runs).toBe(2)
  })

  test('what it creates after ending itself is ended too', () => {
    const count = signal(0)
    let cleaned = false
    let dispose = () => {}
    dispose = createScope(() => {
      effect(() => {
        if (count.get() === 0) return
        dispose()
        onCleanup(() => (cleaned = true))
      })
    })
    count.set(1)
    flush()
    expect(cleaned).toBe(true)
  })
})
