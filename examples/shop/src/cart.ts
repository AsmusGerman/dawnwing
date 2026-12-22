import { computed, createContext, signal, type ReadonlySignal } from 'dawnwing'
import type { Product } from './products'

export interface CartLine {
  product: Product
  quantity: number
}

export interface Cart {
  lines: ReadonlySignal<CartLine[]>
  count: ReadonlySignal<number>
  total: ReadonlySignal<number>
  add(product: Product): void
  removeOne(productId: number): void
  clear(): void
}

export const CartContext = createContext<Cart>('cart')

/** All the logic of the cart, without any UI. */
export function createCart(): Cart {
  const lines = signal<CartLine[]>([])

  function changeQuantity(product: Product, change: number): void {
    const current = lines.get()
    const line = current.find((line) => line.product.id === product.id)
    if (!line) {
      lines.set([...current, { product, quantity: change }])
      return
    }
    const changed = { product, quantity: line.quantity + change }
    lines.set(current.map((other) => (other === line ? changed : other)).filter(({ quantity }) => quantity > 0))
  }

  return {
    lines,
    count: computed(() => lines.get().reduce((sum, { quantity }) => sum + quantity, 0)),
    total: computed(() => lines.get().reduce((sum, { product, quantity }) => sum + product.price * quantity, 0)),
    add: (product) => changeQuantity(product, 1),
    removeOne(productId) {
      const line = lines.get().find(({ product }) => product.id === productId)
      if (line) changeQuantity(line.product, -1)
    },
    clear: () => lines.set([]),
  }
}
