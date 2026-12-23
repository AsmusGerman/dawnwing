# create-dawnwing

Starts a new project with [Dawnwing](https://github.com/AsmusGerman/dawnwing), a small UI library built
on signals.

```bash
npm create dawnwing@alpha
```

It asks for a name and what you want to make. To answer in advance:

```bash
npm create dawnwing@alpha my-app -- --app
npm create dawnwing@alpha my-widget -- --widget
```

| | You get |
|---|---|
| `--app` | A page that loads data, with a store, styles and tests, laid out for more |
| `--widget` | An HTML element in one file, for a page made with anything else |

Both come with TypeScript, Vite and the doctor. You need Node 22.18 or later.
