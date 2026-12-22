export interface Product {
  id: number
  name: string
  kind: 'fresh' | 'bakery' | 'pantry'
  price: number
  description: string
  image: string
}

export async function fetchProducts(url: string, options: { signal: AbortSignal }): Promise<Product[]> {
  const response = await fetch(url, options)
  if (!response.ok) throw new Error(`The shop answered ${response.status}`)
  return response.json()
}

export const formatPrice = (price: number) => `$${price.toFixed(2)}`
