import { component, css, each, inject, when } from 'dawnwing'
import { CartContext } from './cart.store'
import { formatPrice } from '../products/products.model'

const styles = css`
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.5rem 0;
    border-top: 1px solid #e2e8f0;
  }
  button {
    border: 1px solid #cbd5e1;
    border-radius: 0.5rem;
    padding: 0.4rem 0.75rem;
    background: white;
    font: inherit;
    cursor: pointer;
  }
  .total {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 1rem;
    font-weight: 700;
  }
`

export const CartSummary = component<{ onCheckout: () => void }>(({ onCheckout }) => {
  const cart = inject(CartContext)
  const lines = each(() => cart.lines.get(), (line) => line.product.id)
  const filled = when(() => cart.count.get() > 0)

  return (
    <section class={styles}>
      <h2>Cart</h2>
      <ul>
        <lines.items>
          {(line) => (
            <li>
              <span>
                {line.get().quantity} × {line.get().product.name}
              </span>
              <button
                onClick={() => cart.removeOne(line.get().product.id)}
                aria-label={`Remove one ${line.get().product.name}`}
              >
                −
              </button>
            </li>
          )}
        </lines.items>
      </ul>
      <lines.empty>
        <p>Your cart is empty.</p>
      </lines.empty>
      <filled.yes>
        <div class="total">
          <span>Total {formatPrice(cart.total.get())}</span>
          <button onClick={onCheckout}>Check out</button>
        </div>
      </filled.yes>
    </section>
  )
})
