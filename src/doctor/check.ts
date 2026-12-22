import type { types as t } from '@babel/core'
import type { Source } from './source.ts'

/** Replaces part of the code. */
export interface Edit {
  start: number
  end: number
  text: string
}

export interface Finding {
  node: t.Node
  /** What happens, in the words of the person's own code. */
  message: string
  /** What to do about it. */
  help: string
  /** Only when there is one right answer. */
  fix?: Edit
}

export interface Check {
  name: string
  run(source: Source, tools: Tools): Iterable<Finding>
}

export interface Tools {
  /** Finds another file of the project, for checks that follow an import. */
  open(from: string, specifier: string): Source | undefined
}
