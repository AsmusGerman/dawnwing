import { component, css, effect, provide, signal } from 'dawnwing'
import { navigate, router } from 'dawnwing/router'
import { CartContext, createCart } from './cart/cart.store'
import { CartSummary } from './cart/CartSummary'
import { CheckoutPage } from './checkout/CheckoutPage'
import { ProductList } from './products/ProductList'
import { ProductPage } from './products/ProductPage'
import { formatPrice } from './products/products.model'
import { loadProducts, ProductsContext } from './products/products.store'
import { routes } from './routes'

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
  provide(ProductsContext, loadProducts())

  const paid = signal(0)
  const pages = router(routes)

  effect(() => {
    document.title = cart.count.get() > 0 ? `Shop (${cart.count.get()})` : 'Shop'
  })

  function finish(): void {
    paid.set(cart.total.get())
    cart.clear()
    navigate(routes.thanks())
  }

  return (
    <main class={styles}>
      <header>
        <h1>Shop</h1>
        <span>{cart.count.get()} in cart</span>
      </header>

      <div class="columns">
        <div class="panel">
          <pages.shop>
            <ProductList />
          </pages.shop>
          <pages.product>{(params) => <ProductPage id={params.get().id} />}</pages.product>
          <pages.checkout>
            <CheckoutPage onOrdered={finish} />
          </pages.checkout>
          <pages.thanks>
            <h2>Thank you</h2>
            <p>You paid {formatPrice(paid.get())}.</p>
            <a href={routes.shop()}>Back to the shop</a>
          </pages.thanks>
          <pages.notFound>
            <h2>There is nothing here</h2>
            <a href={routes.shop()}>Go to the shop</a>
          </pages.notFound>
        </div>
        <aside class="panel">
          <CartSummary onCheckout={() => navigate(routes.checkout())} />
        </aside>
      </div>
    </main>
  )
})
