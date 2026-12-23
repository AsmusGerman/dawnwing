import { effect } from '../lifetime/effect'
import { onCleanup } from '../lifetime/scope'
import { view, type View } from '../render/view'
import { afterUpdates } from '../signals/queue'
import { signal, State, untracked, type ReadonlySignal, type Signal } from '../signals/signals'
import { readControl, writeControl, type Control } from './control'

export interface Field<T> extends Signal<T> {
  /** Connects an element: `<input ref={email.bind} />`. For radio buttons, connect each of them. */
  readonly bind: (control: Control) => void
  /**
   * Shown when the value is not right, with the reason. It waits until the person has finished with
   * the field or has tried to send the form.
   */
  readonly invalid: View<string>
}

export class FormField<T> extends State<T> implements Field<T> {
  /** The elements that show this field: several for a group of radio buttons. */
  private readonly controls = new Set<Control>()
  private readonly isDone = signal(false)
  private resets = 0
  /** What the browser says, from `required`, `type="email"` and so on, in the person's language. */
  private readonly browserMessage = signal('')
  private readonly rejection = signal<{ value: T; message: string } | undefined>(undefined)

  constructor(
    private readonly name: string,
    private readonly initial: T,
    /** What the form itself says about this field. */
    private readonly formMessage: () => string | false | undefined,
    private readonly wasTried: ReadonlySignal<boolean>,
    private readonly afterPress: (callback: () => void) => void,
  ) {
    super(initial)
  }

  readonly invalid = view(() => {
    const message = this.shownMessage()
    return message ? [message] : []
  })

  readonly bind = (control: Control): void => {
    control.name ||= this.name
    this.controls.add(control)

    let active = true
    const update = () => {
      if (!active) return
      writeControl(control, untracked(() => this.get()))
      this.askBrowser()
    }
    effect(() => {
      this.get()
      update()
    })
    // The options of a select, and attributes that are not fixed, are added after this.
    afterUpdates(update)
    const options = control instanceof HTMLSelectElement ? new MutationObserver(update) : undefined
    options?.observe(control, { childList: true, subtree: true })

    effect(() => {
      if (this.shownMessage()) control.setAttribute('aria-invalid', 'true')
      else control.removeAttribute('aria-invalid')
    })

    const onInput = () => {
      this.set(readControl(control, untracked(() => this.get())) as T)
      this.askBrowser()
    }
    const onChange = () => {
      onInput()
      const { resets } = this
      this.afterPress(() => {
        // The click may have been on the reset button.
        if (active && resets === this.resets) this.isDone.set(true)
      })
    }
    control.addEventListener('input', onInput)
    control.addEventListener('change', onChange)
    onCleanup(() => {
      active = false
      control.removeEventListener('input', onInput)
      control.removeEventListener('change', onChange)
      options?.disconnect()
      this.controls.delete(control)
      this.askBrowser()
    })
  }

  askBrowser(): void {
    const messages = [...this.controls].map((control) => control.validationMessage)
    this.browserMessage.set(messages.find(Boolean) ?? '')
  }

  message(): string | undefined {
    const rejection = this.rejection.get()
    // A rejection is about one value. With another one, it may be fine.
    if (rejection && isSame(rejection.value, this.get())) return rejection.message
    return this.browserMessage.get() || this.formMessage() || undefined
  }

  private shownMessage(): string | undefined {
    return this.isDone.get() || this.wasTried.get() ? this.message() : undefined
  }

  /** `value` is what was sent. Returns whether the field still has it, so that the message is shown. */
  reject(message: string, value: T): boolean {
    this.rejection.set({ value, message })
    return isSame(value, this.get())
  }

  isChanged(): boolean {
    return !isSame(this.get(), this.initial)
  }

  reset(): void {
    this.resets++
    this.set(this.initial)
    this.isDone.set(false)
    this.rejection.set(undefined)
    // The browser may have changed an element without telling us.
    for (const control of this.controls) writeControl(control, this.initial)
    this.askBrowser()
  }

  firstControl(): Control | undefined {
    return this.controls.values().next().value
  }
}

/** Lists, such as the chosen options, are the same if they have the same things in them. */
function isSame(a: unknown, b: unknown): boolean {
  if (!Array.isArray(a) || !Array.isArray(b)) return Object.is(a, b)
  return a.length === b.length && a.every((item, index) => Object.is(item, b[index]))
}
