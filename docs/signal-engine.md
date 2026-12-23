# Signal engine decision

Keep `alien-signals/system` for the current alpha. The lockfile resolves 3.2.1.
Changing the engine would require matching the public timing and lifetime contracts below.
The current measurements do not identify graph traversal as the dominant cost.

## Ownership and migration risks

| Concern | Current implementation | What a replacement must preserve |
| --- | --- | --- |
| Graph edges | `src/signals/signals.ts` uses link, unlink, dirty checks and propagation | A changed branch drops its old inputs. Reading a signal twice must not create duplicate notifications. |
| Change detection | State tracks the pending and committed values. Computed caches a value or error. | Object.is equality, including NaN and signed zero. Unchanged derived values suppress effects. |
| Scheduling | `src/signals/queue.ts` batches jobs by microtask and runs parents first. | Synchronous flush, disposal during a pending round, error isolation and callbacks after updates. |
| Unobserved computations | Computed releases links and remembers source and value pairs. | Reads can reuse the cached value without leaving a live subscription. Observation must restore links. |
| Circles | A computed that is running counts as out of date, and refuses to be read. After the first circle, checks look for more of them. Nothing lets go of its dependencies during a check. | A circle is an error for everyone in it, whenever it closes, and it ends when the circle opens. Computeds that need each other at different moments keep updating. `tests/signals/circles.test.ts` compares random graphs with plain calculation. |
| Multiple library copies | A shared reader and local relays bridge independently bundled graphs. | Preserve the timing described in [design](design.md), including the limits of per-copy flush. |
| Lifetime and debugging | Effect checks whether its reaction has dependencies. The tracer observes reaction execution and current links. | Preserve empty-effect detection, actual dependencies after branch changes and cleanup. Avoid exposing engine nodes as a public protocol. |

The most fragile integration is the numeric flag mapping in `src/signals/signals.ts`.
Review it alongside the semantics of `depsTail`, propagation during a running reaction and the
unwatched callback whenever updating the dependency. Type checking alone cannot verify numeric meanings.

## Alternatives considered

- **Tune the current adapter.** Start here. Compare one change at a time against the same checkout and keep
  the failure, scheduling and ownership tests unchanged. Check both repeated and distinct reads.
- **Adapt a different signal implementation.** Prototype behind the current signal and reaction interfaces
  if traces show persistent graph costs. Account for extra scheduling, the cross-copy protocol and
  lost visibility into direct dependencies. A competitor's faster microbenchmark alone does not justify migration.
- **Maintain a custom graph.** This transfers responsibility for propagation, stale-edge removal,
  cycle behavior and disposal to Dawnwing. Revisit only if independent implementations cannot satisfy
  a documented semantic or size requirement.

## Evidence and decision procedure

The merged comparison at [PR 37](https://github.com/AsmusGerman/dawnwing/pull/37) measured synchronous
writes in Node with browser exports. One run gave Dawnwing 5.080 µs for a 100-node chain and
6.798 µs for fan-out, compared with 4.613 and 6.145 µs for Preact Signals Core.
The comparison includes adapters, scheduling and output checks. It does not isolate `link` or
`propagate`, and the result predates subsequent runtime changes.

1. Reproduce a representative slowdown. Run `bun bench/signals.ts` and
   `bash bench/compare-signals.sh` on the same host. Record runtime versions and the commit.
2. Profile the workload and attribute time to graph operations, the queue, user calculations or DOM work.
   If a graph operation dominates, prototype a narrow change. Avoid changing the compiler in the same experiment.
3. Run `bun run check` across the browser matrix and `bun run check:package`. Include the
   cross-copy, lifetime, error, form and conditional rendering suites.
4. Compare `bun run bench --mode runtime --base ../main` and
   `bun run bench --memory --base ../main` on matching revisions. Inspect repeated samples for
   retained heap, listener growth and document counts. Separate sampled allocations from live bytes.
5. Adopt a replacement only after repeatable improvements on the motivating workload, no
   readiness or cleanup regressions, and passing existing size and speed budgets. Retain the old
   adapter until the benchmark and compatibility results are reviewable together.
