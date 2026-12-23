# Your app

Made with [Dawnwing](https://github.com/AsmusGerman/dawnwing).

| Command | What it does |
|---|---|
| `npm run dev` | Shows the page, and updates it while you work |
| `npm run check` | Types, the doctor, then the tests. Run it before you share your work |
| `npm test` | Runs the tests again after each change |
| `npm run build` | Makes the finished page in `dist` |

## Where things are

```
src/
  main.tsx              starts the app
  App.tsx               the layout
  page.css              fonts and colors for the whole page
  books/
    books.model.ts      what a book is. No signals
    books.api.ts        asks the server
    books.store.ts      the books as they are now
    BookList.tsx        what people see
    BookList.css        its styles, and only its
```

The books are an example. To begin your own, make a folder next to `books`, and delete `books` and
`public/books.json` when you no longer need them.

## The guides

They are in `node_modules/dawnwing/docs`:

- `guide.md`: signals, components and context
- `sources.md`: lists, conditions and data that arrives later
- `router.md`: more than one page
- `forms.md`: forms
- `structure.md`: where new files go, and why
