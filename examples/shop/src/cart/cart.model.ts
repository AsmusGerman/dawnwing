import type { Product } from '../products/products.model'

export interface CartLine {
  product: Product
  quantity: number
}

/** The lines with more or less of one product. A line with nothing left goes away. */
export function changeQuantity(lines: CartLine[], product: Product, change: number): CartLine[] {
  const line = lines.find((line) => line.product.id === product.id)
  if (!line) return [...lines, { product, quantity: change }]
  const changed = { product, quantity: line.quantity + change }
  return lines.map((other) => (other === line ? changed : other)).filter(({ quantity }) => quantity > 0)
}

export const countOf = (lines: CartLine[]) => lines.reduce((sum, { quantity }) => sum + quantity, 0)

export const totalOf = (lines: CartLine[]) => lines.reduce((sum, { product, quantity }) => sum + product.price * quantity, 0)
