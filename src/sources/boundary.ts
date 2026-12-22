import { Effect } from '../lifetime/effect'
import { onCleanup, requireScope, type Scope } from '../lifetime/scope'
import { childrenOf } from '../render/children'
import { place } from '../render/insert'
import { Block, createAnchor, removeRange, type Renderable } from '../render/renderable'
import { view, type View } from '../render/view'
import { signal, untracked, type Signal } from '../signals/signals'

export interface Boundary {
  /** What may fail. Gone as soon as something in it does. */
  content: (props: { children?: Renderable }) => Block
  /** Shown instead, with the error. */
  failed: View<Error>
  /** Creates the content again, from the start. */
  retry(): void
}

export interface BoundaryOptions {
  /** Called with every error, to send it somewhere. Without it, errors go to the console. */
  onError?: (error: Error) => void
}

/**
 * Keeps an error in one part of the page away from the rest.
 *
 * ```tsx
 * const chart = boundary()
 *
 * <chart.content><Chart /></chart.content>
 * <chart.failed>
 *   {(error) => <p>{error.get().message} <button onClick={chart.retry}>Try again</button></p>}
 * </chart.failed>
 * ```
 *
 * It catches what goes wrong while the content is created and when it updates: in components,
 * effects, tags and `onMount`. It does not catch errors in event listeners, because the page is
 * still intact then, nor failed requests: those are the `error` of a `resource`.
 */
export function boundary({ onError = console.error }: BoundaryOptions = {}): Boundary {
  const failure = signal<Error | undefined>(undefined)

  const fail = (thrown: unknown) => {
    const error = thrown instanceof Error ? thrown : new Error(String(thrown))
    // The first error is the cause. Others in the same update usually follow from it.
    if (!untracked(() => failure.get())) failure.set(error)
    onError(error)
  }

  return {
    content: (props) => new BoundaryBlock(childrenOf(props) as Renderable, failure, fail),
    failed: view(() => {
      const error = failure.get()
      return error ? [error] : []
    }),
    retry: () => failure.set(undefined),
  }
}

class BoundaryBlock extends Block {
  constructor(
    private readonly children: Renderable,
    private readonly failure: Signal<Error | undefined>,
    private readonly onFail: (error: unknown) => void,
  ) {
    super()
  }

  attach(parent: Node, before: Node | null): void {
    const end = parent.insertBefore(createAnchor(), before)
    new Content(requireScope('A boundary'), this.children, end, this.failure, this.onFail).start()
  }
}

/** Creates the content, and creates it again after a retry. Errors from inside it end up here. */
class Content extends Effect {
  constructor(
    parent: Scope,
    private readonly children: Renderable,
    private readonly end: Node,
    private readonly failure: Signal<Error | undefined>,
    private readonly onFail: (error: unknown) => void,
  ) {
    super(parent)
  }

  protected execute(): void {
    if (this.failure.get()) return

    const parent = this.end.parentNode!
    const first = parent.insertBefore(createAnchor(), this.end)
    const last = parent.insertBefore(createAnchor(), this.end)
    onCleanup(() => removeRange(first, last))
    try {
      place(parent, this.children, last)
    } catch (error) {
      this.clear()
      this.onFail(error)
    }
  }

  override fail(error: unknown): void {
    this.onFail(error)
  }
}
