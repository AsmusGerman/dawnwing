# Router

The router is a source whose states are the pages of your app. It is a separate import, so a page
that does not need it does not load it.

```tsx
import { component } from 'dawnwing'
import { defineRoutes, router } from 'dawnwing/router'

export const routes = defineRoutes({
  home: '/',
  product: '/products/:id',
  docs: '/docs/*page',
})

const App = component(() => {
  const pages = router(routes)
  return (
    <>
      <nav>
        <a href={routes.home()}>Home</a>
        <a href={routes.product({ id: 5 })}>Product 5</a>
      </nav>

      <pages.home>Welcome</pages.home>
      <pages.product>{(params) => <Product id={params.get().id} />}</pages.product>
      <pages.docs>{(params) => <Docs page={params.get().page} />}</pages.docs>
      <pages.notFound>There is nothing here.</pages.notFound>
    </>
  )
})
```

Like every source, you can place a page in more than one spot: its content in the middle, and its
own buttons in the header.

## Links

**Use ordinary links.** `routes.product({ id: 5 })` makes the address, and TypeScript tells you if a
page or a parameter does not exist.

The router only takes over links to its own pages. Every other link works as always, so you can add
it to one part of a site that a server makes. If your app is not at the root, say so:

```ts
defineRoutes({ home: '/', product: '/products/:id' }, { base: '/shop' })
```

From code, use `navigate(routes.home())`. With `{ replace: true }`, the back button skips the entry.

## Parameters and the query

`:id` matches one part of the address, and `*page` at the end matches everything that is left. If
several routes match, the most specific one wins, in any order.

**When only a parameter changes, the page stays**, and `params` updates. A `resource` follows it by
itself:

```tsx
const product = resource(() => id.get(), fetchProduct)
```

For the query, read `url`:

```tsx
const search = computed(() => url.get().searchParams.get('search') ?? '')

navigate(routes.home({ query: { search: 'apple' } }), { replace: true })
```

## Pages for some people only

You do not need a guard. A page is a view, so use a condition in it:

```tsx
<pages.account>
  <session.yes>{(user) => <Account user={user} />}</session.yes>
  <session.no><Login /></session.no>
</pages.account>
```

This decides what people see. Your server still has to protect the data.

## A layout for several pages

Give the section one route, and use a second router inside it. The layout stays while its pages
change.

```tsx
const site = defineRoutes({ home: '/', settings: '/settings/*section' })
const sections = defineRoutes({ profile: '/settings/profile', billing: '/settings/billing' })
```

## Load a page when it is needed

```tsx
const AdminPage = component(() => {
  const page = resource(() => true, () => import('./Admin'))
  return (
    <>
      <page.loading>Loading…</page.loading>
      <page.error>This page could not be loaded.</page.error>
      <page.data>{(module) => module.get().Admin({})}</page.data>
    </>
  )
})
```

## Good to know

- **Your server must answer every address of the app** with the same HTML. In Laravel that is one
  route: `Route::view('/shop/{any?}', 'shop')->where('any', '.*')`.
- **A new page starts at the top**, or at the part named after `#`. Going back returns to where you
  were, as far as the browser remembers it.
- **Set the title yourself**, with an `effect` that changes `document.title`. It names the tab and the
  entry in the history.
- **It cannot stop someone from leaving a page yet**, for example to ask about unsaved changes.
