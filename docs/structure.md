# How to lay out a project

Dawnwing works with any folders. This is what we use in the [examples](../examples), and why.

**Group by what it is about, not by what kind of file it is.** What changes together stays together: to
change the cart, you open `cart/`.

```
src/
  main.tsx               starts the app
  App.tsx                the layout, and what all pages share
  routes.ts
  products/
    products.model.ts    what a product is
    products.api.ts      asks the server
    products.store.ts    the products as they are now
    ProductList.tsx
    ProductList.css
  cart/
    cart.model.ts
    cart.store.ts
    CartSummary.tsx
  shared/                what several features need
```

## Four roles

The end of the name says what a file does. A small feature does not need all of them.

| File | What it holds | May use |
|---|---|---|
| `cart.model.ts` | Types, and the rules as plain functions. No signals | Other models |
| `orders.api.ts` | Requests | Models |
| `cart.store.ts` | Signals, what people can do with them, and the context | Models and requests |
| `CartSummary.tsx` | What people see, with its [styles](styles.md) next to it | All of them |

**Each one only knows those above it.** So you can test a model without a page, and change how something
looks without touching what it does. Signals live in a store, or in the component if nobody else needs
them.

## Coming from somewhere else

| You are looking for | Here |
|---|---|
| `types/` or `models/` | The model of the feature. A type for one file only stays in that file |
| `services/` | `.api.ts` if it talks to a server, `.store.ts` if it keeps something |
| `hooks/` | A function that uses signals, such as `createClock()`. In the store, or in `shared/` |
| `components/` | In the feature. In `shared/` once a second feature needs it |
| `utils/` | In the model, or in `shared/` with a name that says what it is about |

Folders by kind look tidy at first. Later, each change goes through five of them, and `types/` and
`utils/` collect things that nobody dares to remove.

## Start small

- **One file is fine.** Make a folder when a feature has about three files.
- **Split a file when it does two things,** not when it reaches a number of lines.
- **Move something to `shared/` the second time you need it,** not in advance. What is in there knows
  nothing about any feature.
- **Import from the file itself.** An `index.ts` that only passes things on makes circles easy, and hides
  where things are.

Each example is checked for these rules by [one test](../tests/build/structure.test.ts), which you can
copy to your project.
