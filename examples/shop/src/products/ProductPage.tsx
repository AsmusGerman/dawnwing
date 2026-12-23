import { component, computed, css, inject, when } from 'dawnwing'
import { CartContext } from '../cart/cart.store'
import { formatPrice } from './products.model'
import { ProductsContext } from './products.store'
import { routes } from '../routes'

const styles = css`
  img {
    width: 10rem;
    border-radius: 1rem;
  }
  button {
    padding: 0.5rem 1rem;
    border: 0;
    border-radius: 999px;
    background: #0f766e;
    color: white;
    font: inherit;
    cursor: pointer;
  }
`

export const ProductPage = component<{ id: string }>(({ id }) => {
  const cart = inject(CartContext)
  const products = inject(ProductsContext)
  const product = computed(() => products.latest()?.find((product) => String(product.id) === id.get()))
  const found = when(() => product.get())

  return (
    <article class={styles}>
      <p>
        <a href={routes.shop()}>All products</a>
      </p>
      <products.loading>Loading…</products.loading>
      <products.error>{(error) => <p role="alert">{error.get().message}.</p>}</products.error>
      <products.data>
        <found.yes>
          {(product) => (
            <>
              <img src={product.get().image} alt="" />
              <h2>{product.get().name}</h2>
              <p>{product.get().description}</p>
              <button onClick={() => cart.add(product.get())}>Add for {formatPrice(product.get().price)}</button>
            </>
          )}
        </found.yes>
        <found.no>We do not have this product.</found.no>
      </products.data>
    </article>
  )
})
