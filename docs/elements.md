# Use Dawnwing in any page

`defineElement` turns a component into an HTML element. It then works in a page from Laravel,
Rails or WordPress, or inside React or Vue.

```tsx
// quantity-picker.tsx
import { component, css, defineElement, signal, type Renderable } from 'dawnwing'

const styles = css`
  :scope { display: inline-block; padding: 1rem; border: 1px solid #ccc }
  button { background: teal; color: white }
`

interface QuantityProps {
  start: number
  max?: number
  onQuantityChange: (value: number) => void
  children?: Renderable
}

const Quantity = component<QuantityProps>(({ start, max, onQuantityChange, children }) => {
  const value = signal(start.get())
  const add = () => {
    value.set(Math.min(value.get() + 1, max.get() ?? Infinity))
    onQuantityChange(value.get())
  }
  return (
    <section class={styles}>
      {children} <b>{value.get()}</b> <button onClick={add}>+</button>
    </section>
  )
})

defineElement('quantity-picker', Quantity, {
  props: { start: { from: Number, default: 1 }, max: Number },
})
```

```html
<script src="/widget.js"></script>

<quantity-picker start="2" max="10"><strong>Apples</strong></quantity-picker>

<script>
  document.querySelector('quantity-picker').addEventListener('quantity-change', (event) => {
    console.log(event.detail)
  })
</script>
```

To get one file to include, build it as a library:

```ts
// vite.config.ts
import { defineConfig } from 'vite'
import { dawnwing } from 'dawnwing/vite'

export default defineConfig({
  plugins: [dawnwing()],
  build: {
    lib: { entry: 'quantity-picker.tsx', formats: ['iife'], name: 'widget', fileName: () => 'widget.js' },
  },
})
```

## Props

`props` says how to read each attribute. Its name is the prop's name with dashes: `maxSize` is
`max-size`.

| Reader | Attribute | Value |
|---|---|---|
| `String` | `label="Apples"` | `'Apples'` |
| `Number` | `max="10"` | `10` |
| `Boolean` | `open` | `true`. As in HTML, `open="false"` is also true: leave it out for false. |
| `JSON.parse` | `items='[1, 2]'` | `[1, 2]` |

Any function from text to a value works. HTML cannot promise that an attribute is there, so a prop
that your component requires needs a `default`. TypeScript tells you if you forget.

From JavaScript, set properties instead: `element.items = [1, 2]`.

## Events

Event props become DOM events that bubble. `onQuantityChange(5)` sends `quantity-change`, with `5` as
`event.detail`. Do not name one after a native event such as `onClick`: the page would get both.

## Content

What is inside the element arrives as `children`. If the element is removed, it stops and its
content is put back. If it is only moved, it keeps running.

## Styles

`css` returns a class name for the root of a component. The styles reach everything inside, up to
the next element that has its own.

- They never leak out to the page.
- The page's styles still reach **in**, because there is no shadow DOM. That way your component
  picks up the page's fonts and colors. Set what you need to be fixed.
- For values that change, use a custom property: `style={{ '--size': size.get() }}`, and
  `var(--size)` in the styles.

They use the browser's own `@scope`, which needs Chrome 118, Safari 17.4 or Firefox 146, or later.

## Share state between elements

Each element is its own small app, so context does not travel from one to the next. Use a module:

```ts
// cart.ts
import { signal } from 'dawnwing'

export const cart = signal<string[]>([])
```

Every element that reads `cart` updates, wherever it is on the page.
