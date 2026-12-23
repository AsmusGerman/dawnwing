import type { SourceFile } from './examples.model'

/** The code of each example is a file of its own, so a visitor only loads what they open. */
const loaders: Record<string, () => Promise<{ default: SourceFile[] }>> = {
  'annual-report': () => import('virtual:sources/annual-report'),
  arcade: () => import('virtual:sources/arcade'),
  earthquakes: () => import('virtual:sources/earthquakes'),
  shop: () => import('virtual:sources/shop'),
}

export async function fetchSources(name: string): Promise<SourceFile[]> {
  return (await loaders[name]!()).default
}
