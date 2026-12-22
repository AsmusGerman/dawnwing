import { component, computed, css, each, inject, resource, signal } from 'dawnwing'
import { CartContext } from './cart'
import { fetchProducts, formatPrice, type Product } from './products'

const cardStyles = css`
  :scope {
    display: grid;
    grid-template-columns: 4rem 1fr auto;
    align-items: center;
    gap: 1rem;
    padding: 0.75rem 0;
    border-top: 1px solid #e2e8f0;
  }
  img {
    width: 4rem;
    border-radius: 0.75rem;
  }
  p {
    margin: 0.25rem 0 0;
    color: #64748b;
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

const ProductCard = component<{ product: Product }>(({ product }) => {
  const cart = inject(CartContext)
  const quantity = computed(
    () => cart.lines.get().find((line) => line.product.id === product.get().id)?.quantity ?? 0,
  )

  return (
    <li class={cardStyles}>
      <img src={product.get().image} alt="" />
      <div>
        <strong>{product.get().name}</strong> {formatPrice(product.get().price)}
        <p>{product.get().description}</p>
      </div>
      <button onClick={() => cart.add(product.get())} aria-label={`Add ${product.get().name}`}>
        {quantity.get() > 0 ? `Add (${quantity.get()})` : 'Add'}
      </button>
    </li>
  )
})

const listStyles = css`
  ul {
    margin: 1rem 0 0;
    padding: 0;
    list-style: none;
  }
  input {
    width: 100%;
    box-sizing: border-box;
    padding: 0.6rem 0.9rem;
    border: 1px solid #cbd5e1;
    border-radius: 0.5rem;
    font: inherit;
  }
`

export const ProductList = component(() => {
  const search = signal('')
  const products = resource(() => '/products.json', fetchProducts)
  const found = each(
    () => {
      const words = search.get().trim().toLowerCase()
      return (products.latest() ?? []).filter(({ name, kind }) => `${name} ${kind}`.toLowerCase().includes(words))
    },
    (product) => product.id,
  )

  return (
    <section class={listStyles}>
      <h2>Products</h2>
      <input
        type="search"
        aria-label="Search products"
        placeholder="Search by name or kind"
        value={search.get()}
        onInput={(event) => search.set(event.currentTarget.value)}
      />

      <products.loading>
        <p>Loading products…</p>
      </products.loading>
      <products.error>
        {(error) => (
          <p role="alert">
            {error.get().message}. <button onClick={products.refetch}>Try again</button>
          </p>
        )}
      </products.error>
      <products.data>
        <ul>
          <found.items>{(product) => <ProductCard product={product} />}</found.items>
        </ul>
        <found.empty>
          <p>Nothing matches “{search.get()}”.</p>
        </found.empty>
      </products.data>
    </section>
  )
})
