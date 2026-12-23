# Contributing

Thank you for being here. During the alpha, **telling us where you got stuck helps most**: open an
[issue](https://github.com/AsmusGerman/dawnwing/issues), or ask in the
[discussions](https://github.com/AsmusGerman/dawnwing/discussions). You do not need a solution.

For a small fix, open a pull request right away. For something larger, open an issue first, so that you do
not build what does not fit. By contributing, you agree that your work is under the [MIT license](LICENSE),
like the rest. Everyone follows the [code of conduct](CODE_OF_CONDUCT.md).

## Start

You need [Bun](https://bun.sh).

```bash
bun install
bunx playwright install chromium
bun run check   # types, the doctor, then tests
```

Tests run in a real browser, not a simulated DOM. CI runs them in Chromium, Firefox and WebKit.
To pick one locally: `BROWSER_NAME=firefox bun run test`.

Other commands:

| Command | What it does |
|---|---|
| `bun run example shop` | Opens an example from `examples/`, with the library built from here |
| `bun run site` | Opens the site in `site/`: the start page, and each example next to its code |
| `bun run bench` | Measures speed. Add `--base <folder>` to compare with another copy of Dawnwing |
| `bun run trial` | Makes `dawnwing-trial.zip`, for people who try Dawnwing before it is published |
| `bun run check:create` | Makes, checks and builds a new project of each kind, with the library built from here |
| `bun run check:package` | Installs the packed library in an empty project, and checks its size |

CI runs all of these. A pull request fails if it makes the library more than 20% slower than `main`,
measured side by side on the same machine.

## Rules for the code

- **Write for the next reader.** Prefer plain names and short functions. Comments say why, not what.
- **Fast paths may be less pretty,** but say so in a comment and keep them in one place.
- **Every bug fix comes with a test** that fails without it.
- **Keep the core small.** See the rule in [docs/design.md](docs/design.md).
- **Error messages** start with `[dawnwing]`, say what happened, and say how to fix it.

## Change what new projects start with

`npm create dawnwing` runs the package in `create/`, and copies one of the folders in `create/templates/`.
They are examples too: people learn from them, so keep them small. To try one with the library from here:

```bash
bun run build && bun pm pack --filename /tmp/dawnwing.tgz
node create/dist/index.js /tmp/my-app --app --library file:/tmp/dawnwing.tgz
```

## Change the site

`bun run site:build` makes `site/dist`: plain files for any web server. If the site is not at the root of its
address, say so with `BASE=/dawnwing/ bun run site:build`.

When an example looks different, take its picture again with `bun run site:pictures`, after a build. The notes
next to the code are in `site/src/examples/examples.model.ts`, and a test checks that each one still finds
its line.

## Add a check to the doctor

A check is one file in `src/doctor/checks/`. In `tests/doctor/checks.test.ts`, give it code that it must
find, and at least as much code that looks similar and is fine. **If it cannot be sure, it stays quiet.**
A false alarm is worse than a miss.

## The workflows

Actions are named by their exact commit, because a tag can be moved to other code. Dependabot suggests the
updates.

## Pull requests

One idea per pull request. `bun run check` must pass.

To publish a version, see [RELEASING.md](RELEASING.md).
