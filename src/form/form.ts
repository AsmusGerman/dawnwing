import { onCleanup } from '../lifetime/scope'
import { view, type View } from '../render/view'
import { computed, signal, untracked } from '../signals/signals'
import { shownIf } from '../sources/presence'
import { FormField, type Field } from './field'
import { createPressWatcher } from './press'

/** What is wrong, by the name of the field. Fields that are fine can be left out. */
export type Messages<Values> = { [Name in keyof Values]?: string | false | undefined }

export interface FormOptions<Values> {
  /** For what HTML cannot say, such as two passwords that must be the same. */
  validate?: (values: Values) => Messages<Values>
}

export interface Form<Values, Result> {
  /** One signal per value, to connect to an element. */
  readonly fields: { readonly [Name in keyof Values]-?: Field<Values[Name]> }
  /** Shown until it is sent, also while sending. The place for the form itself. */
  readonly open: View<true>
  readonly sending: View<true>
  /** Shown once it is sent, with what sending returned. */
  readonly sent: View<Result>
  /** Shown when sending failed, until the next try. */
  readonly failed: View<Error>
  /** Connects the element: `<form ref={contact.bind}>`. */
  readonly bind: (element: HTMLFormElement) => void
  /** Checks the values and sends them. If one is not right, goes to its field instead. */
  submit(): Promise<void>
  /** Back to the start: the first values, and not sent. */
  reset(): void
  values(): Values
  /** Whether any value is different from the first ones. */
  isChanged(): boolean
}

/**
 * Throw it while sending when the server does not accept a value. The message is shown at its field.
 *
 * ```ts
 * if (response.status === 409) throw new InvalidFields({ email: 'This address is already in use' })
 * ```
 */
export class InvalidFields extends Error {
  constructor(readonly messages: Record<string, string>) {
    super(Object.values(messages).join(' '))
    this.name = 'InvalidFields'
  }
}

type Status<Result> =
  | { is: 'open' | 'sending' }
  | { is: 'sent'; result: Result }
  | { is: 'failed'; error: Error }

/**
 * A source whose states are those of a form.
 *
 * ```tsx
 * const contact = form({ email: '', message: '' }, sendMessage)
 * const { email, message } = contact.fields
 *
 * <contact.open>
 *   <form ref={contact.bind}>
 *     <input type="email" required aria-label="Email" ref={email.bind} />
 *     <email.invalid>{(reason) => <p role="alert">{reason.get()}</p>}</email.invalid>
 *     <textarea required aria-label="Message" ref={message.bind} />
 *     <button>Send</button>
 *   </form>
 * </contact.open>
 * <contact.sent>Thank you!</contact.sent>
 * <contact.failed>{(error) => <p role="alert">{error.get().message}</p>}</contact.failed>
 * ```
 *
 * It uses the browser's own rules, such as `required`, but shows their messages where you place them.
 */
export function form<Values extends object, Result>(
  initial: Values,
  send: (values: Values, options: { signal: AbortSignal }) => Promise<Result> | Result,
  { validate }: FormOptions<Values> = {},
): Form<Values, Result> {
  const status = signal<Status<Result>>({ is: 'open' })
  const wasTried = signal(false)
  const messages = computed(() => validate?.(values()) ?? ({} as Messages<Values>))
  let sending = new AbortController()

  const names = Object.keys(initial) as (keyof Values & string)[]
  const afterPress = createPressWatcher()
  const all = names.map(
    (name) => new FormField(name, initial[name], () => messages.get()[name], wasTried, afterPress),
  )
  const fields = Object.fromEntries(names.map((name, index) => [name, all[index]]))

  function values(): Values {
    return Object.fromEntries(names.map((name, index) => [name, all[index]!.get()])) as Values
  }

  /** Goes to the first field that is not right, in the order of the page. Returns if there is one. */
  function goToInvalid(): boolean {
    const invalid = all.filter((field) => field.message())
    const controls = invalid.flatMap((field) => field.firstControl() ?? [])
    controls.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
    controls[0]?.focus()
    return invalid.length > 0
  }

  async function submit(): Promise<void> {
    if (status.get().is === 'sending') return
    wasTried.set(true)
    // Attributes such as `required` may have changed since the last time.
    for (const field of all) field.askBrowser()
    if (goToInvalid()) return

    const { signal } = (sending = new AbortController())
    status.set({ is: 'sending' })
    const submitted = values()
    try {
      const result = await send(submitted, { signal })
      if (!signal.aborted) status.set({ is: 'sent', result })
    } catch (thrown) {
      if (signal.aborted) return
      if (thrown instanceof InvalidFields && reject(thrown.messages, submitted)) return
      status.set({ is: 'failed', error: thrown instanceof Error ? thrown : new Error(String(thrown)) })
    }
  }

  /** Returns false if no field can show a message: we do not have it, or its value is another one by now. */
  function reject(messages: Record<string, string>, submitted: Values): boolean {
    const known = names.filter((name) => messages[name])
    const isShown = known.map((name) => (fields[name] as FormField<unknown>).reject(messages[name]!, submitted[name]))
    if (!isShown.includes(true)) return false
    status.set({ is: 'open' })
    goToInvalid()
    return true
  }

  function reset(): void {
    sending.abort()
    status.set({ is: 'open' })
    wasTried.set(false)
    for (const field of all) field.reset()
  }

  function bind(element: HTMLFormElement): void {
    // The browser still checks the values, but leaves showing the messages to us.
    const previous = element.noValidate
    const events = new AbortController()
    onCleanup(() => {
      events.abort()
      element.noValidate = previous
    })
    element.noValidate = true
    element.addEventListener('submit', (event) => {
      event.preventDefault()
      void submit()
    }, { signal: events.signal })
    element.addEventListener('reset', (event) => {
      event.preventDefault()
      reset()
    }, { signal: events.signal })
  }

  onCleanup(() => sending.abort())

  return {
    fields: fields as unknown as Form<Values, Result>['fields'],
    open: view(() => shownIf(status.get().is !== 'sent')),
    sending: view(() => shownIf(status.get().is === 'sending')),
    sent: view(() => {
      const now = status.get()
      return now.is === 'sent' ? [now.result] : []
    }),
    failed: view(() => {
      const now = status.get()
      return now.is === 'failed' ? [now.error] : []
    }),
    bind,
    submit: () => untracked(submit),
    reset: () => untracked(reset),
    values,
    isChanged: () => all.some((field) => field.isChanged()),
  }
}
