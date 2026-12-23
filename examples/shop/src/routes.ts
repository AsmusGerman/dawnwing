import { defineRoutes } from 'dawnwing/router'

export const routes = defineRoutes(
  {
    shop: '/',
    product: '/products/:id',
    checkout: '/checkout',
    thanks: '/thanks',
  },
  // The shop can be a part of a larger site.
  { base: import.meta.env.BASE_URL },
)
