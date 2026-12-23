# Forms

A form is a source: it is open, being sent, sent, or it failed. It is a separate import, so a page
without forms does not load it.

```tsx
import { component } from 'dawnwing'
import { form } from 'dawnwing/form'

const Contact = component(() => {
  const contact = form({ email: '', message: '' }, sendMessage)
  const { email, message } = contact.fields

  return (
    <section>
      <contact.open>
        <form ref={contact.bind}>
          <label>
            Email <input type="email" required ref={email.bind} />
          </label>
          <email.invalid>{(reason) => <p role="alert">{reason.get()}</p>}</email.invalid>

          <label>
            Message <textarea required ref={message.bind} />
          </label>
          <message.invalid>{(reason) => <p role="alert">{reason.get()}</p>}</message.invalid>

          <button>Send</button>
        </form>
      </contact.open>

      <contact.sending>Sending…</contact.sending>
      <contact.sent>Thank you!</contact.sent>
      <contact.failed>{(error) => <p role="alert">{error.get().message}</p>}</contact.failed>
    </section>
  )
})
```

`form` takes the first values and a function that sends them. `ref` connects each element.

| View | Shown |
|---|---|
| `open` | Until it is sent, also while sending. The place for the form itself |
| `sending` | While the function runs |
| `sent` | Once it is done, with what the function returned |
| `failed` | When it threw an error, until the next try |

While it is being sent, another click does nothing. What people wrote stays there if it fails.

## Fields

Each field is a signal: `email.get()` reads it, `email.set('')` changes it and its element. It has the
type of its first value:

| First value | Element |
|---|---|
| `''` | A text field, a `<select>`, or radio buttons with a `value` |
| `0` | A number. It is `NaN` while the field is empty |
| `false` | A checkbox |
| `['mon']` | Checkboxes with a `value`, or `<select multiple>` |
| `undefined as File \| undefined` | A file |

Connect radio buttons and groups of checkboxes one by one, all to the same field.

## Checking

**The rules are those of HTML:** `required`, `type="email"`, `min`, `maxlength`, `pattern`. The browser
writes the messages, in the language of the person. `invalid` shows them where you want.

A message waits until someone has finished with a field or has tried to send. When sending is tried
and something is not right, the first such field gets the focus. Its element has `aria-invalid`, which
you can also use in CSS.

For what HTML cannot say, add `validate`:

```ts
const account = form({ password: '', again: '' }, createAccount, {
  validate: ({ password, again }) => ({ again: password !== again && 'The passwords are not the same' }),
})
```

Some things only the server knows. Throw `InvalidFields`, and the message appears at its field until
the value changes:

```ts
async function createAccount(values: Account, { signal }: { signal: AbortSignal }) {
  const response = await fetch('/accounts', { method: 'POST', body: JSON.stringify(values), signal })
  if (response.status === 409) throw new InvalidFields({ email: 'This address is already in use' })
  if (!response.ok) throw new Error('We could not create your account')
}
```

Pass on `signal` if sending should stop when the form leaves the page. Leave it out if the request
must be completed anyway.

## More

- `contact.reset()` goes back to the first values, to start again. So does `<button type="reset">`.
- `contact.submit()` sends it from code.
- `contact.values()` gives all values, and `contact.isChanged()` tells if any is not the first one.
- A field that is not on the page is not checked by the browser's rules, but its value is sent.
- `validate` answers at once. For a check that takes time, use `InvalidFields` when sending.
