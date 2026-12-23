# Styles

Styles belong to one component. You write them next to its code, or in a file of their own. Both follow
the same rules, and you can mix them.

## In the code

```tsx
import { component, css } from 'dawnwing'

const styles = css`
  :scope { padding: 1rem }
  button { color: teal }
`

const Card = component(() => <section class={styles}>…</section>)
```

`css` returns a class name. Put it on the root element. `:scope` is that element.

## In a file

```css
/* Card.css */
:scope { padding: 1rem }
button { color: teal }
```

```tsx
import styles from './Card.css?scoped'

const Card = component(() => <section class={styles}>…</section>)
```

It is a normal CSS file, so your editor, Sass (`Card.scss?scoped`), PostCSS and `@import` all work. If
you change it while you develop, the page keeps its state.

To tell TypeScript about these imports, add this line to any `.d.ts` file in `src`:

```ts
/// <reference types="dawnwing/client" />
```

**Do not forget `?scoped`.** Without it, `import './page.css'` is for the whole page. That is what you
want for fonts, colors and resets.

## Which one

| | `` css`…` `` | `Card.css?scoped` |
|---|---|---|
| Short styles | Best: all in one place | |
| More than about 40 lines | | Best: the component stays easy to read |
| Values from TypeScript | `${WIDTH}px` | A custom property |
| In the build | Part of the JavaScript | A `.css` file, that loads at the same time |
| A widget that has to be [one file](elements.md) | Best | You also have to load the `.css` file |
| Needs | Nothing | The Vite plugin |

## The rules

- **They never leak out,** and stop at the next element with styles of its own.
- **The page's styles still reach in,** because there is no shadow DOM. That way your component picks up
  the page's fonts and colors. Set what you need to be fixed.
- **CSS Modules work too** (`Card.module.css`), but scoped styles around them do not know where to stop.
  Do not put a component with CSS Modules inside one with scoped styles.

They use the browser's own `@scope`, which needs Chrome 118, Safari 17.4 or Firefox 146, or later.

## Values that change

Use a custom property:

```tsx
<div class={styles} style={{ '--size': `${size.get()}px` }} />
```

```css
:scope { width: var(--size) }
```

## Are styles copied for each component?

No. All components of a kind share one style sheet. It is made once, when the file loads, and each
element only gets a class name. A thousand cards are a thousand class names and one sheet.

That is why `css` belongs at the top of the file. In a component, it runs again for each one, and each
new value adds a sheet that stays. The [doctor](doctor.md#repeated-styles) finds that.
