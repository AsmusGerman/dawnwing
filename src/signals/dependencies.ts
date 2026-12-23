import type { Computed, Reaction } from './signals'

/** Debug-only snapshot. Keep the graph's link representation private to this folder. */
export function directDependencies(reader: Computed<unknown> | Reaction): object[] {
  const sources: object[] = []
  for (let edge = reader.deps; edge; edge = edge.nextDep) sources.push(edge.dep)
  return sources
}
