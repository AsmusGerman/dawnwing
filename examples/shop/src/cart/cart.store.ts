import { computed, createContext, signal, type ReadonlySignal } from 'dawnwing'
import type { Product } from '../products/products.model'
import { changeQuantity, countOf, totalOf, type CartLine } from './cart.model'

export interface Cart {
  lines: ReadonlySignal<CartLine[]>
  count: ReadonlySignal<number>
  total: ReadonlySignal<number>
  add(product: Product): void
  removeOne(productId: number): void
  clear(): void
}

export const CartContext = createContext<Cart>('cart')

/** The cart as it is now, and what people can do with it. */
export function createCart(): Cart {
  const lines = signal<CartLine[]>([])
  return {
    lines,
    count: computed(() => countOf(lines.get())),
    total: computed(() => totalOf(lines.get())),
    add: (product) => lines.set(changeQuantity(lines.get(), product, 1)),
    removeOne(productId) {
      const line = lines.get().find(({ product }) => product.id === productId)
      if (line) lines.set(changeQuantity(lines.get(), line.product, -1))
    },
    clear: () => lines.set([]),
  }
}
