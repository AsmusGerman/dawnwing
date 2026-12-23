import { createContext, resource, type Resource } from 'dawnwing'
import { fetchProducts } from './products.api'
import type { Product } from './products.model'

/** Loaded once by the app, and shown by several pages. */
export const ProductsContext = createContext<Resource<Product[]>>('products')

export const loadProducts = () => resource(() => import.meta.env.BASE_URL, fetchProducts)
