import { describe, expect, expectTypeOf, test, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { component, each, effect, flush, signal } from '../../src'
import { form, InvalidFields, type Field } from '../../src/form'
import { render } from '../helpers'

type Fillable = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

/** What a person does: types something, and leaves the field. */
function fill(control: Fillable, value: string, { andLeave = true } = {}): void {
  control.value = value
  control.dispatchEvent(new Event('input', { bubbles: true }))
  if (andLeave) control.dispatchEvent(new Event('change', { bubbles: true }))
  flush()
}

const settle = async () => {
  await new Promise((resolve) => setTimeout(resolve))
  flush()
}

/** A form that asks for an email address, whose answers the test decides. */
function openContact() {
  const requests: { values: unknown; signal: AbortSignal; answer(value: string): void; fail(error: unknown): void }[] = []
  let contact!: ReturnType<typeof create>
  const create = () =>
    form({ email: '', message: 'Hi' }, (values, { signal }) => {
      expectTypeOf(values).toEqualTypeOf<{ email: string; message: string }>()
      return new Promise<string>((answer, fail) => requests.push({ values, signal, answer, fail }))
    })
  const page = render(
    component(() => {
      contact = create()
      const { email, message } = contact.fields
      return (
        <section>
          <contact.open>
            <form ref={contact.bind}>
              <textarea ref={message.bind} required />
              <message.invalid>{(reason) => <i>{reason.get()}</i>}</message.invalid>
              <input type="email" required ref={email.bind} />
              <email.invalid>{(reason) => <b>{reason.get()}</b>}</email.invalid>
              <button>Send</button>
            </form>
          </contact.open>
          <contact.sending>sending</contact.sending>
          <contact.sent>{(answer) => `sent: ${answer.get()}`}</contact.sent>
          <contact.failed>{(error) => `failed: ${error.get().message}`}</contact.failed>
        </section>
      )
    }),
  )
  flush()
  const send = () => {
    page.find('button').click()
    flush()
  }
  return { ...page, requests, send, contact, email: page.find<HTMLInputElement>('input') }
}

describe('sending', () => {
  test('goes through its states, and keeps the element while it sends', async () => {
    const { requests, send, text, email, find } = openContact()
    fill(email, 'ana@example.com')
    send()
    expect(requests[0]!.values).toEqual({ email: 'ana@example.com', message: 'Hi' })
    expect(text()).toBe('Sendsending')
    expect(find('input')).toBe(email)
    requests[0]!.answer('thanks')
    await settle()
    expect(text()).toBe('sent: thanks')
  })

  test('sends once, however often you click', () => {
    const { requests, send, email } = openContact()
    fill(email, 'ana@example.com')
    send()
    send()
    expect(requests.length).toBe(1)
  })

  test('after a failure you can try again with what you wrote', async () => {
    const { requests, send, text, email } = openContact()
    fill(email, 'ana@example.com')
    send()
    requests[0]!.fail('offline')
    await settle()
    expect(text()).toBe('Sendfailed: offline')
    expect(email.value).toBe('ana@example.com')
    send()
    expect(text()).toBe('Sendsending')
    expect(requests.length).toBe(2)
  })

  test('is cancelled when the form is reset or leaves the page', async () => {
    const { requests, send, text, email, contact, unmount } = openContact()
    fill(email, 'ana@example.com')
    send()
    contact.reset()
    requests[0]!.answer('late')
    await settle()
    expect([requests[0]!.signal.aborted, text(), email.value]).toEqual([true, 'Send', ''])
    fill(email, 'ana@example.com')
    send()
    unmount()
    expect(requests[1]!.signal.aborted).toBe(true)
  })
})

describe('checking', () => {
  test('uses the rules of the browser, and says so only when it is time', () => {
    const { email, find, host, requests, send } = openContact()
    expect(host.querySelector('b')).toBeNull()
    fill(email, 'ana', { andLeave: false })
    expect(host.querySelector('b')).toBeNull()
    fill(email, 'ana')
    expect(find('b').textContent).toBe(email.validationMessage)
    expect(email.getAttribute('aria-invalid')).toBe('true')

    send()
    expect(requests.length).toBe(0)

    fill(email, 'ana@example.com', { andLeave: false })
    expect(host.querySelector('b')).toBeNull()
    expect(email.hasAttribute('aria-invalid')).toBe(false)
  })

  test('sending goes to the first field that is not right, in the order of the page', () => {
    const { email, find, send } = openContact()
    fill(find<HTMLTextAreaElement>('textarea'), '')
    send()
    expect(document.activeElement).toBe(find('textarea'))
    expect(find('b').textContent).not.toBe('')
    fill(find<HTMLTextAreaElement>('textarea'), 'Hello')
    send()
    expect(document.activeElement).toBe(email)
  })

  test('a message does not move the button away from under the mouse', async () => {
    const { email, find } = openContact()
    find('form').style.display = 'grid'
    await userEvent.type(email, 'ana')
    await userEvent.click(find('button'))
    await vi.waitFor(() => expect(document.activeElement).toBe(email))
    expect(find('b').textContent).toBe(email.validationMessage)
  })

  test('a message that waited for the click does not come back after a reset', async () => {
    const { email, find, host } = openContact()
    find<HTMLButtonElement>('button').type = 'reset'
    await userEvent.type(email, 'ana')
    await userEvent.click(find('button'))
    await vi.waitFor(() => expect(email.value).toBe(''))
    await settle()
    expect(host.querySelector('b')).toBeNull()
  })

  test('the server can reject a value, until it is another one', async () => {
    const { email, find, host, requests, send, text } = openContact()
    fill(email, 'ana@example.com')
    send()
    requests[0]!.fail(new InvalidFields({ email: 'Already used' }))
    await settle()
    expect(find('b').textContent).toBe('Already used')
    expect(text()).not.toContain('failed')
    expect(document.activeElement).toBe(email)
    fill(email, 'beto@example.com')
    expect(host.querySelector('b')).toBeNull()
    send()
    requests[1]!.fail(new InvalidFields({ phone: 'No such field here' }))
    await settle()
    expect(text()).toContain('failed: No such field here')
  })

  test('validate can compare fields', () => {
    const send = vi.fn()
    const { find, host } = render(() => {
      const account = form({ password: '', again: '' }, send, {
        validate: ({ password, again }) => ({ again: password !== again && 'Not the same' }),
      })
      const { password, again } = account.fields
      return (
        <form ref={account.bind}>
          <input id="one" ref={password.bind} />
          <input id="two" ref={again.bind} />
          <again.invalid>{(reason) => <b>{reason.get()}</b>}</again.invalid>
          <button />
        </form>
      )
    })
    fill(find<HTMLInputElement>('#two'), 'a')
    expect(find('b').textContent).toBe('Not the same')
    fill(find<HTMLInputElement>('#one'), 'a')
    expect(host.querySelector('b')).toBeNull()
    find('button').click()
    expect(send).toHaveBeenCalledOnce()
  })

  test('a field that is not on the page does not stand in the way', () => {
    const isCompany = signal(true)
    const send = vi.fn()
    const { find } = render(() => {
      const order = form({ vat: '' }, send)
      return (
        <form ref={order.bind}>
          {isCompany.get() ? <input required ref={order.fields.vat.bind} /> : null}
          <button />
        </form>
      )
    })
    find('button').click()
    expect(send).not.toHaveBeenCalled()
    isCompany.set(false)
    flush()
    find('button').click()
    expect(send).toHaveBeenCalledOnce()
  })
})

describe('fields', () => {
  test('are signals: changing one changes its element, and the other way round', () => {
    let name!: Field<string>
    let changed!: () => boolean
    const seen: string[] = []
    const { find } = render(() => {
      const person = form({ name: 'Ana' }, () => {})
      name = person.fields.name
      changed = person.isChanged
      effect(() => void seen.push(name.get()))
      return <input ref={name.bind} />
    })
    const input = find<HTMLInputElement>('input')
    expect([input.value, input.name, changed()]).toEqual(['Ana', 'name', false])
    name.set('Beto')
    flush()
    expect([input.value, changed()]).toEqual(['Beto', true])
    fill(input, 'Caro')
    expect(seen).toEqual(['Ana', 'Beto', 'Caro'])
  })

  test('have the type of their first value, for every kind of element', () => {
    const photo = new File(['x'], 'x.png')
    const first = {
      age: 30,
      agrees: false,
      size: 'm',
      color: 'red',
      days: ['mon'],
      extras: ['b'],
      photo: undefined as File | undefined,
    }
    let trip!: ReturnType<typeof form<typeof first, void>>
    const { find, host } = render(() => {
      trip = form(first, () => {})
      const { age, agrees, size, color, days, extras, photo } = trip.fields
      const sizes = each(() => ['s', 'm', 'l'], (size) => size)
      return (
        <form ref={trip.bind}>
          <input id="age" type="number" ref={age.bind} />
          <input id="agrees" type="checkbox" ref={agrees.bind} />
          <select id="size" ref={size.bind}>
            <sizes.items>{(size) => <option value={size.get()}>{size.get()}</option>}</sizes.items>
          </select>
          <input type="radio" value="red" ref={color.bind} />
          <input type="radio" value={'blue'.trim()} ref={color.bind} />
          <input type="checkbox" value="mon" ref={days.bind} />
          <input type="checkbox" value="tue" ref={days.bind} />
          <select id="extras" multiple ref={extras.bind}>
            <option>a</option>
            <option>b</option>
          </select>
          <input id="photo" type="file" ref={photo.bind} />
          <button type="reset">Reset</button>
        </form>
      )
    })
    flush()
    const all = (selector: string) => [...host.querySelectorAll<HTMLInputElement>(selector)]
    const shown = () => ({
      age: find<HTMLInputElement>('#age').value,
      agrees: find<HTMLInputElement>('#agrees').checked,
      size: find<HTMLSelectElement>('#size').value,
      color: all('[type=radio]').map((it) => it.checked),
      days: all('[name=days]').map((it) => it.checked),
      extras: [...find<HTMLSelectElement>('#extras').selectedOptions].map((it) => it.value),
    })
    const atFirst = { age: '30', agrees: false, size: 'm', color: [true, false], days: [true, false], extras: ['b'] }
    expect(shown()).toEqual(atFirst)

    fill(find<HTMLInputElement>('#age'), '31')
    find('#agrees').click()
    fill(find<HTMLSelectElement>('#size'), 'l')
    all('[type=radio]')[1]!.click()
    all('[name=days]')[1]!.click()
    fill(find<HTMLSelectElement>('#extras'), 'a')
    const files = new DataTransfer()
    files.items.add(photo)
    find<HTMLInputElement>('#photo').files = files.files
    find('#photo').dispatchEvent(new Event('change'))
    flush()
    expect(trip.values()).toEqual({ age: 31, agrees: true, size: 'l', color: 'blue', days: ['mon', 'tue'], extras: ['a'], photo })

    fill(find<HTMLInputElement>('#age'), '')
    expect(trip.values().age).toBeNaN()

    find('button').click()
    flush()
    expect(shown()).toEqual(atFirst)
    expect([trip.isChanged(), find<HTMLInputElement>('#photo').value]).toEqual([false, ''])
  })

  test('do not disturb who is typing a number', () => {
    const { find } = render(() => {
      const price = form({ amount: 1 }, () => {})
      return <input ref={price.fields.amount.bind} />
    })
    const input = find<HTMLInputElement>('input')
    fill(input, '2.50')
    expect(input.value).toBe('2.50')
  })

  test('keep their choice when the options of a select arrive later', async () => {
    const countries = signal<string[]>([])
    const { find } = render(() => {
      const address = form({ country: 'uy' }, () => {})
      const list = each(() => countries.get(), (it) => it)
      return (
        <select ref={address.fields.country.bind}>
          <list.items>{(it) => <option>{it.get()}</option>}</list.items>
        </select>
      )
    })
    countries.set(['ar', 'uy'])
    await settle()
    expect(find<HTMLSelectElement>('select').value).toBe('uy')
  })

  test('are typed', () => {
    const check = () => {
      const person = form({ name: '', age: 1 }, async () => 5)
      expectTypeOf(person.fields.age).toEqualTypeOf<Field<number>>()
      // @ts-expect-error no such field
      void person.fields.phone
      // @ts-expect-error no such field to check
      form({ name: '' }, () => {}, { validate: () => ({ nam: 'x' }) })
      // @ts-expect-error a form has no such attribute
      void (<form acton="/send" />)
      // @ts-expect-error a paragraph cannot be filled in
      return <p ref={person.fields.name.bind} />
    }
    expect(check).toBeTypeOf('function')
  })
})

test('a late rejection belongs to the submitted email', async () => {
  const { requests, send, email, text } = openContact()
  fill(email, 'first@example.com')
  send()
  fill(email, 'second@example.com')
  requests[0]!.fail(new InvalidFields({ email: 'Already taken' }))
  await settle()
  // Not at the field, which has another value now. But people must know that nothing was sent.
  expect(text()).toBe('Sendfailed: Already taken')
  expect(email.hasAttribute('aria-invalid')).toBe(false)
  send()
  expect(requests[1]!.values).toMatchObject({ email: 'second@example.com' })
})

test('a retained form releases its handlers on unmount', () => {
  const { find, unmount } = openContact()
  const element = find<HTMLFormElement>('form')
  unmount()
  for (const type of ['submit', 'reset']) {
    expect(element.dispatchEvent(new Event(type, { cancelable: true }))).toBe(true)
  }
  expect(element.noValidate).toBe(false)
})
