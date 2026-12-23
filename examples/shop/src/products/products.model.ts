export interface Product {
  id: number
  name: string
  kind: 'fresh' | 'bakery' | 'pantry'
  price: number
  description: string
  image: string
}

export const formatPrice = (price: number) => `$${price.toFixed(2)}`
