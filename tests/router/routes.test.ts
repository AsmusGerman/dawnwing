import { describe, expect, expectTypeOf, test } from 'vitest'
import { defineRoutes, type RouteParams } from '../../src/router'
import { matchRoute } from '../../src/router/routes'

const routes = defineRoutes({
  files: '/files/*path',
  anything: '/*page',
  product: '/products/:id',
  newProduct: '/products/new',
  review: '/products/:id/reviews/:reviewId',
  products: '/products',
  home: '/',
})
const find = (path: string) => {
  const match = matchRoute(routes, path)
  return match && [match.name, match.params]
}

describe('matching', () => {
  test('takes the most specific route, whatever their order', () => {
    expect(find('/')).toEqual(['home', {}])
    expect(find('/products')).toEqual(['products', {}])
    expect(find('/products/')).toEqual(['products', {}])
    expect(find('/products/new')).toEqual(['newProduct', {}])
    expect(find('/products/7')).toEqual(['product', { id: '7' }])
    expect(find('/products/7/reviews/9')).toEqual(['review', { id: '7', reviewId: '9' }])
    expect(find('/files/a/b.txt')).toEqual(['files', { path: 'a/b.txt' }])
    expect(find('/files')).toEqual(['files', { path: '' }])
    expect(find('/products/7/other')).toEqual(['anything', { page: 'products/7/other' }])
  })

  test('decodes parameters, and survives bad ones', () => {
    expect(find('/products/caf%C3%A9%20%2F')).toEqual(['product', { id: 'café /' }])
    expect(find('/products/100%')).toEqual(['product', { id: '100%' }])
  })

  test('with a base, ignores the rest of the site', () => {
    const shop = defineRoutes({ home: '/', product: '/products/:id' }, { base: '/shop/' })
    expect(shop.home()).toBe('/shop/')
    expect(shop.product({ id: 1 })).toBe('/shop/products/1')
    expect(matchRoute(shop, '/shop')?.name).toBe('home')
    expect(matchRoute(shop, '/shop/products/1')?.name).toBe('product')
    expect(matchRoute(shop, '/shopping')).toBeUndefined()
    expect(matchRoute(shop, '/')).toBeUndefined()
  })
})

describe('addresses', () => {
  test('are encoded, and lead back to the same parameters', () => {
    for (const id of ['7', 'a b', 'a/b', 'ü?#&%']) {
      expect(find(routes.product({ id }))).toEqual(['product', { id }])
    }
    expect(routes.files({ path: 'a b/c' })).toBe('/files/a%20b/c')
    expect(routes.home({ query: { q: 'a b', page: 2, none: undefined }, hash: 'top' })).toBe('/?q=a+b&page=2#top')
  })

  test('are checked', () => {
    expect(() => routes.product({ id: '' })).toThrow('The address of "product" needs a value for "id"')
    expectTypeOf<RouteParams<'/a/:id/*rest'>>().toEqualTypeOf<{ readonly id: string; readonly rest: string }>()
    const check = () => {
      // @ts-expect-error needs an id
      routes.product()
      // @ts-expect-error misspelled
      routes.product({ ID: 1 })
      // @ts-expect-error no such page
      routes.basket()
      // @ts-expect-error the name of a view that router() adds
      defineRoutes({ notFound: '/404' })
    }
    expect(check).toBeTypeOf('function')
  })
})

test('mistakes in routes are explained', () => {
  const define = (paths: Record<string, string>) => () => defineRoutes(paths as { [name: string]: string } & { notFound?: never })
  expect(define({ a: 'products' })).toThrow('must start with a slash')
  expect(define({ a: '/:id/x/:id' })).toThrow('uses a name twice')
  expect(define({ a: '/:' })).toThrow('a parameter without a name')
  expect(define({ a: '/*rest/more' })).toThrow('only the last part can start with *')
  expect(define({ a: '/x/:id', b: '/x/:name' })).toThrow('The routes "a" and "b" match the same addresses')
})
