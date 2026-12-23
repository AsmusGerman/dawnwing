import { defineRoutes } from 'dawnwing/router'

export const routes = defineRoutes({ home: '/', example: '/:name' }, { base: import.meta.env.BASE_URL })
