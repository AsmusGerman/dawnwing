import { types as t, type NodePath } from '@babel/core'
import type { Check, Finding } from '../check.ts'
import { isMethodCall, readsSignal, type Source } from '../source.ts'

/** An effect that only fills another signal is a computed that is late. */
export const computedByEffect: Check = {
  name: 'computed-by-effect',
  *run(source) {
    const findings: Finding[] = []
    source.calls((call) => {
      if (!source.isCallTo(call, 'effect')) return
      const write = onlyStatement(call.get('arguments')[0])
      if (!write || !isMethodCall(write.node, 'set')) return
      const signal = write.node.callee.object
      const value = write.get('arguments')[0]
      if (!t.isIdentifier(signal) || !value || !readsSignal(value)) return
      if (!isOnlyWrittenHere(source, write, signal.name)) return
      findings.push({
        node: call.node,
        message: `This effect only calculates "${signal.name}" from other signals.`,
        help: `Use const ${signal.name} = computed(() => …). It is never out of date, and it is less code.`,
      })
    })
    yield* findings
  },
}

function onlyStatement(fn: NodePath | undefined): NodePath<t.CallExpression> | undefined {
  if (!fn?.isArrowFunctionExpression() && !fn?.isFunctionExpression()) return undefined
  let body = fn.get('body') as NodePath
  if (body.isBlockStatement()) {
    const statements = body.get('body')
    if (statements.length !== 1 || !statements[0]!.isExpressionStatement()) return undefined
    body = statements[0]!.get('expression') as NodePath
  }
  if (body.isUnaryExpression({ operator: 'void' })) body = body.get('argument') as NodePath
  return body.isCallExpression() ? body : undefined
}

/** If something else sets it too, it is state of its own that the effect only resets. */
function isOnlyWrittenHere(source: Source, write: NodePath, name: string): boolean {
  const binding = write.scope.getBinding(name)
  if (!binding?.path.isVariableDeclarator()) return false
  if (!source.isCallTo(binding.path.get('init') as NodePath, 'signal')) return false
  return binding.referencePaths.every((use) => {
    const { parentPath } = use
    if (!parentPath?.isMemberExpression() || parentPath.node.object !== use.node) return false
    const call = parentPath.parentPath
    return !isMethodCall(call.node, 'set') || call.node === write.node
  })
}
