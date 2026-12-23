# Changelog

Until 1.0, any version can change the API. Changes that can break your code are marked **Breaking**.

## 0.1.0-alpha.1

The first version. It is a new library, not an update of xzo: nothing from xzo's API carries over.

- **Signals:** `signal`, `computed`, `untracked`, `flush`, with `get()` and `set()`
- **Lifetimes:** `effect`, `onCleanup`, `createScope`, and context with `createContext`, `provide`, `inject`
- **Components:** `component`, `mount`, `onMount`, `forwardProps`, and typed JSX through a Vite plugin
- **Sources:** `each`, `when`, `match`, `resource`, `selector`, and `view` to write your own
- **Errors:** `boundary` keeps a part of the page that breaks away from the rest
- **Any page:** `defineElement` for custom elements, and `css` for scoped styles
- **Router:** `defineRoutes`, `router`, `navigate`, `url`, from `dawnwing/router`
- **Forms:** `form` and `InvalidFields`, from `dawnwing/form`, with the browser's own rules
- **Several copies:** widgets that were built apart can use each other's signals on one page
- **Doctor:** `npx dawnwing doctor` finds mistakes that TypeScript cannot see, also in Vite while you develop

Known limits:

- It only runs in the browser. There is no server rendering.
- `css` needs Chrome 118, Safari 17.4 or Firefox 146, or later.
- The router cannot stop someone from leaving a page with unsaved changes.
- Forms cannot check a value with the server while someone types, and have no lists of repeated fields.
