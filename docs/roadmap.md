# Roadmap

This is a plan, not a promise. What people say about the alpha can change the order.

## Now: the alpha

Two or three real components, on real sites, by people who did not write the library. `bun run trial`
makes a kit for them. What gets in their way is what we do next.

## Later: our own compiler

Today we use a compiler made for another library, with our corrections around it. Our own would:

- **Create rows faster.** It can put the places for text in the HTML itself. In our measurements,
  creating rows is what is furthest behind hand-written code.
- **Remove odd limits,** such as fragments that cannot go directly inside a tag.
- **Explain mistakes** at the right line, because it would share its understanding of the code with
  the [doctor](doctor.md).

We only replace the compiler if the benchmark shows that it is worth it.

## Also wanted

- Forms: checks that ask the server while someone types, and lists of repeated fields
- Asking before someone leaves a page with unsaved changes
- A doctor that follows a source into other components and contexts
- `npm create dawnwing`, and a playground in the browser
- Server rendering
- The browser's own signals, once they exist. Only `src/signals/` would change.
