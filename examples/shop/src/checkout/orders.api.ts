import { InvalidFields } from 'dawnwing/form'
import type { CartLine } from '../cart/cart.model'

export interface Order {
  name: string
  email: string
  lines: CartLine[]
}

/** The example has no server, so this plays its part. Try to order as `blocked@example.com`. */
export async function sendOrder(order: Order, { signal }: { signal: AbortSignal }): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 300))
  signal.throwIfAborted()
  if (order.email === 'blocked@example.com') throw new InvalidFields({ email: 'We cannot send orders to this address' })
}
