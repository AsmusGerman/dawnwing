import { describe, expect, test, vi } from 'vitest'
import {
  boundary,
  component,
  each,
  effect,
  flush,
  onCleanup,
  onMount,
  signal,
  type Boundary,
  type Renderable,
} from '../../src'
import { captureReportedErrors, render } from '../helpers'

let alive = 0
/** Counts who is there, so that we see if something is left behind. */
const Alive = component<{ children?: Renderable }>(({ children }) => {
  alive++
  onCleanup(() => alive--)
  return <i>{children}</i>
})

/** Shows `content` inside a boundary, with something healthy around it. */
function guard(content: () => Renderable) {
  const errors: string[] = []
  let part!: Boundary
  const page = render(() => {
    part = boundary({ onError: (error) => errors.push(error.message) })
    return (
      <main>
        before <part.content>{content()}</part.content>
        <part.failed>{(error) => <b>failed: {error.get().message}</b>}</part.failed> after
      </main>
    )
  })
  return { ...page, errors, retry: () => (part.retry(), flush()) }
}

describe('catches an error', () => {
  const broken = signal(false)
  const breakIf = (isBroken: boolean) => {
    if (isBroken) throw new Error('broken')
    return 'fine'
  }

  const parts: Record<string, () => Renderable> = {
    'in the setup of a component': () => {
      const Part = component(() => breakIf(broken.get()))
      return <>{broken.get() ? <Part /> : 'fine'}</>
    },
    'between tags': () => <p>{breakIf(broken.get())}</p>,
    'in an attribute': () => <p title={breakIf(broken.get())}>fine</p>,
    'in an effect': () => {
      const Part = component(() => {
        effect(() => void breakIf(broken.get()))
        return 'fine'
      })
      return <Part />
    },
    'in a row': () => {
      const list = each(() => (broken.get() ? [1, 2] : [1]), (n) => n)
      return <list.items>{(n) => <u>{breakIf(n.get() === 2)}</u>}</list.items>
    },
    'in onMount': () => {
      const Part = component(() => {
        onMount(() => void breakIf(true))
        return 'mounted'
      })
      return <>{broken.get() ? <Part /> : 'fine'}</>
    },
    'deep inside': () => <Alive><p><Alive>{breakIf(broken.get())}</Alive></p></Alive>,
  }

  test.for(Object.entries(parts))('%s, when it updates', ([, content]) => {
    const { text, errors, retry } = guard(() => <Alive>{content()}</Alive>)
    expect(text()).toBe('before fine after')
    broken.set(true)
    flush()
    expect(text()).toBe('before failed: broken after')
    expect(errors).toEqual(['broken'])
    expect(alive).toBe(0)

    // Still broken: it fails again, and says so again.
    retry()
    expect(text()).toBe('before failed: broken after')
    expect(errors).toEqual(['broken', 'broken'])

    broken.set(false)
    retry()
    expect(text()).toBe('before fine after')
    broken.set(true)
    flush()
    expect(text()).toBe('before failed: broken after')
    broken.set(false)
  })

  test.for(Object.entries(parts))('%s, from the start', ([, content]) => {
    broken.set(true)
    const { text, retry, unmount, host } = guard(content)
    flush()
    expect(text()).toBe('before failed: broken after')
    broken.set(false)
    retry()
    expect(text()).toBe('before fine after')
    unmount()
    expect([host.innerHTML, alive]).toEqual(['', 0])
  })
})

test('the rest of the page goes on, and what failed stops', () => {
  const count = signal(0)
  let runsInside = 0
  const Part = component(() => {
    effect(() => void (count.get(), runsInside++))
    return <p>{count.get() === 1 ? fail() : count.get()}</p>
  })
  const fail = () => {
    throw new Error('one')
  }
  const { text } = render(() => {
    const part = boundary({ onError: () => {} })
    return [<part.content><Part /></part.content>, <part.failed>failed</part.failed>, <em> count {count.get()}</em>]
  })
  count.set(1)
  flush()
  runsInside = 0
  count.set(2)
  flush()
  expect(text()).toBe('failed count 2')
  expect(runsInside).toBe(0)
})

test('half of the content is never there, not even for a moment', () => {
  const { text } = guard(() => [
    <i>half</i>,
    () => {
      throw new Error('broken')
    },
  ])
  expect(text()).not.toContain('half')
})

test('shows the first error, and tells about all of them', () => {
  const broken = signal(false)
  const { text, errors } = guard(() =>
    ['first', 'second'].map((name) => () => {
      if (broken.get()) throw new Error(name)
      return name
    }),
  )
  broken.set(true)
  flush()
  expect(text()).toContain('failed: first')
  expect(errors).toEqual(['first', 'second'])
})

test('the closest one takes it, and an error in "failed" goes to the next', () => {
  const step = signal('')
  const log: string[] = []
  const { text } = render(() => {
    const outer = boundary({ onError: (error) => log.push(`outer ${error.message}`) })
    const inner = boundary({ onError: (error) => log.push(`inner ${error.message}`) })
    const breakOn = (name: string) => {
      if (step.get().includes(name)) throw new Error(name)
      return name
    }
    return [
      <outer.content>
        [<inner.content>{breakOn('content')}</inner.content>
        <inner.failed>{() => <b>{breakOn('fallback')}</b>}</inner.failed>]
      </outer.content>,
      <outer.failed>outer failed</outer.failed>,
    ]
  })
  expect(text()).toBe('[content]')
  step.set('content')
  flush()
  expect(text()).toBe('[fallback]')
  step.set('content fallback')
  flush()
  expect(text()).toBe('outer failed')
  expect(log).toEqual(['inner content', 'outer fallback'])
})

test('writes to the console unless told otherwise, and accepts anything thrown', () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const { text } = render(() => {
    const part = boundary()
    const Part = component(() => {
      throw 'just text'
    })
    return [<part.content><Part /></part.content>, <part.failed>{(error) => error.get().message}</part.failed>]
  })
  expect(text()).toBe('just text')
  expect(log).toHaveBeenCalledOnce()
  log.mockRestore()
})

test('without a boundary, errors still go to the page', () => {
  const errors = captureReportedErrors()
  const broken = signal(false)
  render(
    component(() => {
      onMount(() => {
        throw new Error('mount')
      })
      effect(() => {
        if (broken.get()) throw new Error('effect')
      })
      return null
    }),
  )
  broken.set(true)
  flush()
  expect(errors.sort()).toEqual(['effect', 'mount'])
})

test('a throwing reporter cannot skip unrelated updates', () => {
  const errors = captureReportedErrors()
  const broken = signal(false)
  const Child = component(() => {
    effect(() => {
      if (broken.get()) throw new Error('child')
    })
    return null
  })
  const { text } = render(() => {
    const part = boundary({ onError: () => { throw new Error('reporter') } })
    return [<part.content><Child /></part.content>, <part.failed>fallback</part.failed>,
      <span>{broken.get() ? 'updated' : 'initial'}</span>]
  })
  broken.set(true)
  flush()
  expect(errors).toContain('reporter')
  expect(text()).toBe('fallbackupdated')
})
