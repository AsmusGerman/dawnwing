# Roadmap

This is a plan, not a promise. What people say about the alpha can change the order.

## Now: the alpha

Two or three real components, on real sites, by people who did not write the library.

## Next: a doctor

`npx dawnwing doctor` reads your code and tells you what is wrong, why, and how to fix it. It knows
what a general linter cannot: how signals, scopes and sources work.

**What only we can find.** A source describes all its states, so we can see which ones you forgot:

```text
src/Orders.tsx:12  forgotten-state
  "orders" can fail, but <orders.error> is not shown anywhere.
  People will see an empty page if the request fails.
```

**Mistakes that TypeScript does not see.** Each of these looks right and does nothing, or leaks:

| Check | Example |
|---|---|
| `frozen-choice` | `if (!user.get()) return <Login />` in a component. It runs once. |
| `changed-in-place` | `tasks.get().push(task)`. Nothing updates. |
| `lost-scope` | `onCleanup()` after an `await`, or in an event handler |
| `never-cleaned` | `setInterval` or `addEventListener` in a component, without `onCleanup` |
| `computed-by-effect` | An effect that only sets another signal. Use `computed`. |
| `index-as-key` | A list that can change order, with the index as its key |

**How it should work**

- The same checks everywhere: in the terminal, in the browser while you develop, and in CI.
- `--fix` for what has one right answer.
- `--json`, so that other tools and coding assistants can read the result.
- A check that is often wrong is removed. People stop listening to a doctor that cries wolf.
- Our own shop example must always be healthy.

## Later: our own compiler

Today we use a compiler made for another library, with our corrections around it. Our own would:

- **Create rows faster.** It can put the places for text in the HTML itself. In our measurements,
  creating rows is what is furthest behind hand-written code.
- **Remove odd limits,** such as fragments that cannot go directly inside a tag.
- **Explain mistakes** at the right line, because it shares its understanding of the code with the
  doctor.

That is why the doctor comes first: it needs the same analysis, it helps people sooner, and if it is
wrong nobody's app breaks. We only replace the compiler if the benchmark shows that it is worth it.

## Also wanted

- Asking before someone leaves a page with unsaved changes
- Error boundaries: show something else when a part of the page fails
- Forms, as a source
- `npm create dawnwing`, and a playground in the browser
- Server rendering
- The browser's own signals, once they exist. Only `src/signals/` would change.
