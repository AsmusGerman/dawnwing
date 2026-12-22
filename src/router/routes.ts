/** `/products/:id` has `id`, and `/files/*path` has `path`, which can contain slashes. */
type ParamNames<Path extends string> = Path extends `${infer Segment}/${infer Rest}`
  ? ParamName<Segment> | ParamNames<Rest>
  : ParamName<Path>
type ParamName<Segment extends string> = Segment extends `:${infer Name}` | `*${infer Name}` ? Name : never

/** What a page receives. Everything in a URL is text. */
export type RouteParams<Path extends string> = { readonly [Name in ParamNames<Path>]: string }

export interface HrefOptions {
  /** Added after `?`. Undefined values are left out. */
  query?: Record<string, string | number | boolean | undefined>
  hash?: string
}

/** Makes the address of a page: `routes.product({ id: 5 })` is `/products/5`. */
type Href<Path extends string> = [ParamNames<Path>] extends [never]
  ? (options?: HrefOptions) => string
  : (params: { [Name in ParamNames<Path>]: string | number }, options?: HrefOptions) => string

export type Routes<Paths extends Record<string, string>> = { readonly [Name in keyof Paths]: Href<Paths[Name]> }

type Segment = { kind: 'text' | 'param' | 'rest'; value: string }

interface Route {
  name: string
  segments: Segment[]
}

interface RouteTable {
  base: string
  /** The most specific first. */
  routes: Route[]
}

export interface RouteMatch {
  name: string
  params: Record<string, string>
}

const tables = new WeakMap<object, RouteTable>()

/**
 * Names the pages of an app. The result makes links, and tells you at build time if one is wrong.
 *
 * ```ts
 * export const routes = defineRoutes({
 *   home: '/',
 *   product: '/products/:id',
 *   docs: '/docs/*page',
 * })
 *
 * routes.product({ id: 5 }) // '/products/5'
 * ```
 *
 * Use `base` if the app does not live at the root of the site: `{ base: '/shop' }`.
 */
export function defineRoutes<const Paths extends Record<string, string> & { notFound?: never }>(
  paths: Paths,
  options: { base?: string } = {},
): Routes<Paths> {
  const base = (options.base ?? '').replace(/\/+$/, '')
  const routes = Object.entries(paths as Record<string, string>).map(([name, path]) => ({ name, segments: parse(path) }))
  checkForDuplicates(routes)

  const hrefs = Object.fromEntries(routes.map((route) => [route.name, createHref(base, route)]))
  tables.set(hrefs, { base, routes: routes.sort(bySpecificity) })
  return hrefs as unknown as Routes<Paths>
}

function parse(path: string): Segment[] {
  if (!path.startsWith('/')) throw new Error(`[dawnwing] The route "${path}" must start with a slash.`)
  const segments = splitPath(path).map((text): Segment => {
    if (text.startsWith(':')) return { kind: 'param', value: text.slice(1) }
    if (text.startsWith('*')) return { kind: 'rest', value: text.slice(1) }
    return { kind: 'text', value: text }
  })

  const names = segments.filter(({ kind }) => kind !== 'text').map(({ value }) => value)
  if (names.includes('')) throw new Error(`[dawnwing] The route "${path}" has a parameter without a name.`)
  if (new Set(names).size < names.length) throw new Error(`[dawnwing] The route "${path}" uses a name twice.`)
  if (segments.slice(0, -1).some(({ kind }) => kind === 'rest')) {
    throw new Error(`[dawnwing] In the route "${path}", only the last part can start with *.`)
  }
  return segments
}

function splitPath(path: string): string[] {
  return path.split('/').filter((segment) => segment !== '')
}

function checkForDuplicates(routes: Route[]): void {
  const seen = new Map<string, string>()
  for (const { name, segments } of routes) {
    const shape = segments.map(({ kind, value }) => (kind === 'text' ? value : kind === 'param' ? ':' : '*')).join('/')
    const other = seen.get(shape)
    if (other !== undefined) throw new Error(`[dawnwing] The routes "${other}" and "${name}" match the same addresses.`)
    seen.set(shape, name)
  }
}

const RANK = { text: 0, param: 1, rest: 2 }

/** `/products/new` before `/products/:id` before `/*page`, whatever order they are written in. */
function bySpecificity(a: Route, b: Route): number {
  const length = Math.max(a.segments.length, b.segments.length)
  for (let i = 0; i < length; i++) {
    const [left, right] = [a.segments[i], b.segments[i]]
    // A route that ends here is more specific than one that goes on with anything at all.
    if (!left || !right) return left ? 1 : -1
    if (left.kind !== right.kind) return RANK[left.kind] - RANK[right.kind]
  }
  return 0
}

function createHref(base: string, { name, segments }: Route) {
  const hasParams = segments.some(({ kind }) => kind !== 'text')

  return (...args: unknown[]): string => {
    const params = (hasParams ? args[0] : {}) as Record<string, string | number>
    const options = (hasParams ? args[1] : args[0]) as HrefOptions | undefined

    const path = segments.map(({ kind, value }) => {
      if (kind === 'text') return value
      const param = String(params[value] ?? '')
      if (param === '' && kind === 'param') {
        throw new Error(`[dawnwing] The address of "${name}" needs a value for "${value}".`)
      }
      return kind === 'rest' ? splitPath(param).map(encodeURIComponent).join('/') : encodeURIComponent(param)
    })
    return `${base}/${path.join('/')}${toSearch(options?.query)}${options?.hash ? `#${options.hash}` : ''}`
  }
}

function toSearch(query: HrefOptions['query']): string {
  const search = new URLSearchParams()
  for (const [name, value] of Object.entries(query ?? {})) if (value !== undefined) search.set(name, String(value))
  return search.size > 0 ? `?${search}` : ''
}

/** Finds the page for a path. Returns undefined if there is none. */
export function matchRoute(routes: object, path: string): RouteMatch | undefined {
  const table = tables.get(routes)
  if (!table) throw new Error('[dawnwing] router() needs the result of defineRoutes().')

  const { base } = table
  if (path !== base && !path.startsWith(`${base}/`)) return undefined
  const parts = splitPath(path.slice(base.length)).map(decode)

  for (const { name, segments } of table.routes) {
    const params = matchSegments(segments, parts)
    if (params) return { name, params }
  }
  return undefined
}

function matchSegments(segments: Segment[], parts: string[]): Record<string, string> | undefined {
  const params: Record<string, string> = {}
  for (const [i, { kind, value }] of segments.entries()) {
    if (kind === 'rest') {
      params[value] = parts.slice(i).join('/')
      return params
    }
    const part = parts[i]
    if (part === undefined) return undefined
    if (kind === 'param') params[value] = part
    else if (part !== value) return undefined
  }
  return parts.length === segments.length ? params : undefined
}

/** Someone can type anything in the address bar, `%` included. */
export function decode(text: string): string {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}
