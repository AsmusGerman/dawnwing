# Your widget

An HTML element made with [Dawnwing](https://github.com/AsmusGerman/dawnwing). It works in a page from any
server, and inside React or Vue.

| Command | What it does |
|---|---|
| `npm run dev` | Shows `index.html`, a page to try the widget in |
| `npm run check` | Types, then the doctor. Run it before you share your work |
| `npm run build` | Makes `dist/widget.js` |

## Use it in a page

Put `dist/widget.js` on your server, and add two lines:

```html
<script src="/widget.js" defer></script>

<quantity-picker value="2" max="10">Apples</quantity-picker>
```

If letters such as é look wrong, the page does not say that it uses UTF-8. Add `charset="utf-8"` to the
script tag.

## Make it yours

- `src/QuantityPicker.tsx` is the component.
- `src/main.tsx` gives it the name of its tag, and says how to read each attribute. The name needs a dash.

The guides are in `node_modules/dawnwing/docs`. Start with `elements.md`, then `guide.md` and
`sources.md`.
