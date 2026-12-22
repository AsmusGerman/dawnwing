import { types as t, type NodePath } from '@babel/core'
import type { Check, Finding } from '../check.ts'
import type { FunctionPath, Source } from '../source.ts'

const NEEDS_SCOPE = ['effect', 'inject', 'onCleanup', 'onMount', 'provide', 'resource', 'router', 'selector']

/** These functions belong to the component that is being set up, so they must run during setup. */
export const lostScope: Check = {
  name: 'lost-scope',
  *run(source) {
    const findings: Finding[] = []
    source.calls((call) => {
      if (!source.isCallTo(call, ...NEEDS_SCOPE)) return
      const fn = call.getFunctionParent()
      if (!fn) return
      const name = (call.node.callee as t.Identifier).name

      if (fn.node.async && hasAwaitBefore(fn, call.node.start!)) {
        findings.push({
          node: call.node,
          message: `${name}() is called after an await. By then, Dawnwing no longer knows which component it is for.`,
          help: `Call ${name}() before the first await. To load data, use resource().`,
        })
      } else if (runsLater(source, fn)) {
        findings.push({
          node: call.node,
          message: `${name}() is called in a function that runs later, outside of the setup of a component.`,
          help: `Call ${name}() directly in the component, and use what it returns here.`,
        })
      }
    })
    yield* findings
  },
}

function runsLater(source: Source, fn: FunctionPath): boolean {
  return source.roleOf(fn) === 'later'
}

function hasAwaitBefore(fn: NodePath, position: number): boolean {
  let found = false
  fn.traverse({
    Function: (inner) => inner.skip(),
    AwaitExpression(expression) {
      if (expression.node.end! <= position) found = true
    },
  })
  return found
}
