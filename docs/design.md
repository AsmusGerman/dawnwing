# Design

## Who it is for

First, people who add interactive components to pages that already exist: a Laravel or Rails
app, a WordPress site, even a React app. Full single-page apps come after that.

## Five ideas

| Idea | Its one job |
|---|---|
| **Signal** | A value that changes. Read it with `get()`, change it with `set()`. |
| **Scope** | A lifetime. Everything created inside a scope is cleaned up with it. |
| **Context** | A typed value shared down the tree. |
| **Component** | A function from props to DOM. It runs once, in its own scope. |
| **View** | Zero or more keyed things on screen, each in its own scope. |

Everything else is built from these. **If it can be built from `view` and scopes, it is not core.**

## Views are the identity of the library

A list shows 0 to n things. A condition shows 0 or 1. Async data shows 0 or 1 result, error or
loading state. They are the same thing, so they share one implementation.

A *source* is an object with one view per state. You describe the states once, then place them
wherever the layout needs them:

```tsx
const orders = resource(() => user.get().id, fetchOrders)

<header><orders.loading><Spinner /></orders.loading></header>
<main><orders.data>{(data) => <Orders orders={data} />}</orders.data></main>
```

## Decisions

**Signals use `get()` and `set()`.** This matches the TC39 signals proposal. TypeScript cannot
narrow a method call, so `user.get() && user.get().name` is an error. In templates, views solve
this by passing you the value that exists.

**Updates are deferred to a microtask.** Several changes in a row cause one update. `flush()`
applies pending updates immediately, for tests and for measuring layout.

**Keep the current signal engine.** Dawnwing owns scheduling and observable behavior.
The graph algorithm comes from `alien-signals/system`. A replacement must also preserve
lifetime and debugger behavior. See the [signal engine decision](signal-engine.md).

**Copies of Dawnwing get along.** Widgets that were built apart each bring their own copy, and may be
on the same page. A signal of one works in the other: in effects, computeds, props and content. The
copies share only who is reading now, so they may have different versions. Everything else stays
apart: context does not cross over, a component is used through `mount` or `defineElement`, and
`flush` only applies the updates of its own copy.

**Reading across copies.** A direct signal read sees a write immediately. A computed in a
different copy with an active subscriber can still return its cached value until the writing
copy runs its relay. Flushing only the reading copy cannot advance that relay. For one hop,
flush the writer and then the reader in deterministic tests. In applications, let the queues
settle or keep derivations that require synchronous reads in the same copy as their inputs.
Longer chains can take multiple microtasks. The bridge assumes both copies implement the
same reader and watch protocol.

**Components are functions, not registered tag names.** They are typed, tree-shakeable and
cannot collide with HTML elements. A wrapper turns one into a custom element when a plain HTML
page needs it.

**Props are read-only signals.** They stay reactive when destructured. `children` and event
props such as `onAdd` (`on` plus a capital letter) are passed as they are.

**Children are created where they are shown.** `<Card>{…}</Card>` passes a recipe, not finished
DOM, so children stay reactive and see the context that `Card` provides.

**Element attributes take values, props take values or signals.** Write `title={name.get()}` on an
element. TypeScript rejects a signal there.

**Setup functions are imported, not methods on a context object.** `onMount`, `onCleanup`,
`effect` and `inject` find the current scope themselves, so reusable logic is a plain function.
They only work while setup runs synchronously.

**Elements have no shadow DOM.** Dawnwing elements should look at home in the page they are added to, so
the page's styles reach in. `css` keeps our own styles from leaking out, with the browser's `@scope`
instead of a CSS library.

**Attributes are never guaranteed.** In `defineElement`, a prop that the component requires must have
a default. The component itself can then trust its types.

**The router is a source.** Each page is a view, so guards are conditions, layouts are components, and
there is nothing new to learn. It only takes over links to its own pages, because Dawnwing often
lives inside a site that a server makes.

**Forms use the browser's rules.** `required` and `type="email"` already work, are translated and are
known by screen readers. We only decide when and where a message is shown. A schema library can be used
inside `validate`.

**No event delegation.** We measured it and any gain was within the noise. Without it,
`event.currentTarget` is always the element you expect.

## Known limits of the JSX compiler

We use `babel-plugin-jsx-dom-expressions`, behind our own Vite plugin so that it can be replaced.
`src/compiler/live-content.ts` adds one thing: what a function between tags returns stays current, so
`{(task) => (task.get().done ? <Done /> : <Open />)}` does what it says. This holds for `return`
statements too, but not for an early `if (…) return`, because the rest of the function runs once.

A fragment cannot be written directly inside a tag (put it in braces), and `style` objects use CSS
names (`font-size`).

## Not in scope for now

A static site generator, a UI component kit, our own signal algorithm, server rendering.
