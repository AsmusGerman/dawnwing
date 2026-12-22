import { createContext, resource, type Resource } from 'dawnwing'

export interface Product {
  id: number
  name: string
  kind: 'fresh' | 'bakery' | 'pantry'
  price: number
  description: string
  image: string
}

/** Loaded once by the app, and shown by several pages. */
export const ProductsContext = createContext<Resource<Product[]>>('products')

export const loadProducts = () => resource(() => '/products.json', fetchProducts)

async function fetchProducts(url: string, options: { signal: AbortSignal }): Promise<Product[]> {
  const response = await fetch(url, options)
  if (!response.ok) throw new Error(`The shop answered ${response.status}`)
  return response.json()
}

export const formatPrice = (price: number) => `$${price.toFixed(2)}`
