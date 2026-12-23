import { types as t, type NodePath } from '@babel/core'
import type { Check, Finding } from '../check.ts'

/** With the position as key, a row keeps its place and not its item. */
export const indexAsKey: Check = {
  name: 'index-as-key',
  *run(source) {
    const findings: Finding[] = []
    source.calls((call) => {
      if (!source.isCallTo(call, 'each', 'view')) return
      const [read, key] = call.get('arguments')
      if (!key?.isFunction() || !returnsItsIndex(key) || !canChange(read)) return
      findings.push({
        node: key.node,
        message: 'The key is the position in the list. If an item is added or moved, state can follow the position instead of the item.',
        help: 'Use something that belongs to the item, such as (task) => task.id.',
      })
    })
    yield* findings
  },
}

function returnsItsIndex(key: NodePath<t.Function>): boolean {
  const index = key.node.params[1]
  if (!t.isIdentifier(index)) return false
  let body: t.Node = key.node.body
  if (t.isBlockStatement(body)) {
    const [statement] = body.body
    if (body.body.length !== 1 || !t.isReturnStatement(statement) || !statement.argument) return false
    body = statement.argument
  }
  const value = t.isCallExpression(body) && t.isIdentifier(body.callee, { name: 'String' }) ? body.arguments[0] : body
  return t.isIdentifier(value, { name: index.name })
}

/** A list that is written in the code never changes its order. */
function canChange(read: NodePath | undefined): boolean {
  if (!read?.isArrowFunctionExpression()) return true
  return !read.get('body').isArrayExpression()
}
