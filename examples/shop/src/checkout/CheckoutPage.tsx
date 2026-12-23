import { component, css, inject, when } from 'dawnwing'
import { form } from 'dawnwing/form'
import { CartContext } from '../cart/cart.store'
import { sendOrder } from './orders.api'
import { formatPrice } from '../products/products.model'
import { routes } from '../routes'

const styles = css`
  form {
    display: grid;
    gap: 0.75rem;
    max-width: 24rem;
  }
  label {
    display: grid;
    gap: 0.25rem;
  }
  input,
  button {
    border: 1px solid #cbd5e1;
    border-radius: 0.5rem;
    padding: 0.5rem 0.75rem;
    font: inherit;
  }
  input[aria-invalid] {
    border-color: #b91c1c;
  }
  [role='alert'] {
    margin: 0;
    color: #b91c1c;
  }
`

export const CheckoutPage = component<{ onOrdered: () => void }>(({ onOrdered }) => {
  const cart = inject(CartContext)
  const filled = when(() => cart.count.get() > 0)
  const order = form({ name: '', email: '' }, async (customer, { signal }) => {
    await sendOrder({ ...customer, lines: cart.lines.get() }, { signal })
    onOrdered()
  })
  const { name, email } = order.fields

  return (
    <section class={styles}>
      <h2>Check out</h2>
      <filled.no>
        <p>
          There is nothing to pay yet. <a href={routes.shop()}>Go to the shop</a>
        </p>
      </filled.no>
      <filled.yes>
        <form ref={order.bind}>
          <label>
            Name
            <input required autocomplete="name" ref={name.bind} />
          </label>
          <name.invalid>{(reason) => <p role="alert">{reason.get()}</p>}</name.invalid>
          <label>
            Email
            <input type="email" required autocomplete="email" ref={email.bind} />
          </label>
          <email.invalid>{(reason) => <p role="alert">{reason.get()}</p>}</email.invalid>
          <button>Pay {formatPrice(cart.total.get())}</button>
          <order.sending>
            <p role="status">Sending your order…</p>
          </order.sending>
          <order.failed>{(error) => <p role="alert">{error.get().message}</p>}</order.failed>
        </form>
      </filled.yes>
    </section>
  )
})
