import { effect } from '../lifetime/effect'
import { State, untracked } from '../signals/signals'

/** Whether one key is the selected one. Forgotten when nobody reads it any more. */
class IsSelected<K> extends State<boolean> {
  constructor(
    private readonly known: Map<K, IsSelected<K>>,
    private readonly key: K,
    value: boolean,
  ) {
    super(value)
  }

  unwatched(): void {
    this.known.delete(this.key)
  }
}

/**
 * Tells each row whether it is the selected one. When the selection changes, only the row that
 * was selected and the one that is now update, however long the list is.
 *
 * ```tsx
 * const isSelected = selector(() => selectedId.get())
 *
 * <tasks.items>{(task) => <li class={isSelected(task.get().id) ? 'on' : null} />}</tasks.items>
 * ```
 */
export function selector<K>(read: () => K): (key: K) => boolean {
  const known = new Map<K, IsSelected<K>>()
  let selected = untracked(read)

  effect(() => {
    const next = read()
    if (Object.is(next, selected)) return
    known.get(selected)?.set(false)
    known.get(next)?.set(true)
    selected = next
  })

  return (key) => {
    let answer = known.get(key)
    if (!answer) known.set(key, (answer = new IsSelected(known, key, Object.is(key, selected))))
    return answer.get()
  }
}
