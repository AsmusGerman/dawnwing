import { defineRoutes } from 'dawnwing/router'

export const routes = defineRoutes({
  shop: '/',
  product: '/products/:id',
  checkout: '/checkout',
  thanks: '/thanks',
})
