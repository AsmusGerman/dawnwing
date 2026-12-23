import type { Product } from './products.model'

export async function fetchProducts(url: string, options: { signal: AbortSignal }): Promise<Product[]> {
  const response = await fetch(url, options)
  if (!response.ok) throw new Error(`The shop answered ${response.status}`)
  return response.json()
}
