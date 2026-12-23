# Changelog

Until 1.0, any version can change the API. Changes that can break your code are marked **Breaking**.

## Next

- **`npm create dawnwing`** starts a project: an app, or a widget for a page that you already have
- **Styles in their own file:** `import styles from './Card.css?scoped'` scopes a CSS or Sass file to one component, with hot updates. TypeScript needs `/// <reference types="dawnwing/client" />`
- The doctor finds `css` inside a component, where it is made again for each one: `repeated-styles`
- `dawnwing()` from `dawnwing/vite` now returns a list of plugins. Vite takes it as before
- `ref` on an SVG element knows the type of the element

## 0.1.0-alpha.1

The first version. It is a new library, not an update of xzo: nothing from xzo's API carries over.

- **Signals:** `signal`, `computed`, `untracked`, `flush`, with `get()` and `set()`
- **Lifetimes:** `effect`, `onCleanup`, `createScope`, and context with `createContext`, `provide`, `inject`
- **Components:** `component`, `mount`, `onMount`, `forwardProps`, and typed JSX through a Vite plugin
- **Sources:** `each`, `when`, `resource`, `selector`, and `view` to write your own
- **Choosing:** `when` asks yes or no, or shows one of several: values, an enum, a map, or kinds of data, each with its own type
- **Errors:** `boundary` keeps a part of the page that breaks away from the rest
- **Any page:** `defineElement` for custom elements, and `css` for scoped styles
- **Router:** `defineRoutes`, `router`, `navigate`, `url`, from `dawnwing/router`
- **Forms:** `form` and `InvalidFields`, from `dawnwing/form`, with the browser's own rules
- **Several copies:** widgets that were built apart can use each other's signals on one page
- **Doctor:** `npx dawnwing doctor` finds mistakes that TypeScript cannot see, also in Vite while you develop. It knows the members of an enum, and `--deps` lists what each `computed` and `effect` reads
- **Debugging:** `traceEffect`, `dependencyDiagram` and `createTraceExplorer`, from `dawnwing/debug`, show why an effect ran

Known limits:

- It only runs in the browser. There is no server rendering.
- `css` needs Chrome 118, Safari 17.4 or Firefox 146, or later.
- The router cannot stop someone from leaving a page with unsaved changes.
- Forms cannot check a value with the server while someone types, and have no lists of repeated fields.
