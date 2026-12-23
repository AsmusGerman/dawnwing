import type { Product } from './products.model'

/** `base` is the address of the shop, with a slash at the end. */
export async function fetchProducts(base: string, options: { signal: AbortSignal }): Promise<Product[]> {
  const response = await fetch(`${base}products.json`, options)
  if (!response.ok) throw new Error(`The shop answered ${response.status}`)
  const products: Product[] = await response.json()
  return products.map((product) => ({ ...product, image: base + product.image }))
}
