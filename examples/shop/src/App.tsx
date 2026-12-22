import { component, css, effect, match, provide, signal } from 'dawnwing'
import { CartContext, createCart } from './cart'
import { CartSummary } from './CartSummary'
import { ProductList } from './ProductList'
import { formatPrice } from './products'

const styles = css`
  :scope {
    max-width: 60rem;
    margin: 0 auto;
    padding: 2rem 1rem;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .columns {
    display: grid;
    gap: 1.5rem;
  }
  .panel {
    padding: 0.5rem 1.5rem 1.5rem;
    border-radius: 1rem;
    background: white;
    align-self: start;
  }
  @media (min-width: 48rem) {
    .columns {
      grid-template-columns: 3fr 2fr;
    }
  }
`

export const App = component(() => {
  const cart = createCart()
  provide(CartContext, cart)

  const paid = signal(0)
  const page = signal<'shop' | 'thanks'>('shop')
  const current = match(() => page.get(), 'shop', 'thanks')

  effect(() => {
    document.title = cart.count.get() > 0 ? `Shop (${cart.count.get()})` : 'Shop'
  })

  function checkOut(): void {
    paid.set(cart.total.get())
    cart.clear()
    page.set('thanks')
  }

  return (
    <main class={styles}>
      <header>
        <h1>Shop</h1>
        <span>{cart.count.get()} in cart</span>
      </header>

      <current.shop>
        <div class="columns">
          <div class="panel">
            <ProductList />
          </div>
          <aside class="panel">
            <CartSummary onCheckout={checkOut} />
          </aside>
        </div>
      </current.shop>

      <current.thanks>
        <div class="panel">
          <h2>Thank you</h2>
          <p>You paid {formatPrice(paid.get())}.</p>
          <button onClick={() => page.set('shop')}>Back to the shop</button>
        </div>
      </current.thanks>
    </main>
  )
})
