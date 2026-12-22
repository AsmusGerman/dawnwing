# Contributing

You need [Bun](https://bun.sh).

```bash
bun install
bunx playwright install chromium
bun run check   # types, then tests
```

Tests run in a real browser, not a simulated DOM. CI runs them in Chromium, Firefox and WebKit.
To pick one locally: `BROWSER_NAME=firefox bun run test`.

## Rules for the code

- **Write for the next reader.** Prefer plain names and short functions. Comments say why, not what.
- **Fast paths may be less pretty,** but say so in a comment and keep them in one place.
- **Every bug fix comes with a test** that fails without it.
- **Keep the core small.** See the rule in [docs/design.md](docs/design.md).
- **Error messages** start with `[zyo]`, say what happened, and say how to fix it.

## Pull requests

One idea per pull request. `bun run check` must pass.
