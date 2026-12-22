import { types as t, type NodePath } from '@babel/core'
import type { Check, Edit, Finding } from '../check.ts'
import { isSignalRead, propertyName, textOf, type Source } from '../source.ts'

/** What to use instead, for methods that change the array they are called on. */
const COPYING: Record<string, string | undefined> = {
  sort: 'toSorted',
  reverse: 'toReversed',
  splice: 'toSpliced',
}
const CHANGES_ARRAY = new Set(['push', 'pop', 'shift', 'unshift', 'fill', 'copyWithin', ...Object.keys(COPYING)])

/** A signal only knows that something changed when it gets a new value. */
export const changedInPlace: Check = {
  name: 'changed-in-place',
  *run(source) {
    const findings: Finding[] = []
    source.program.traverse({
      CallExpression(call) {
        const { callee } = call.node
        if (!t.isMemberExpression(callee)) return
        const method = propertyName(callee)
        if (method === undefined || !CHANGES_ARRAY.has(method)) return
        const signal = signalBehind(source, call.get('callee.object') as NodePath)
        if (signal) findings.push(changedByMethod(source, call, signal, method))
      },
      AssignmentExpression(assignment) {
        const target = assignment.get('left')
        if (target.isMemberExpression()) report(target, assignment.node)
      },
      UpdateExpression(update) {
        const target = update.get('argument')
        if (target.isMemberExpression()) report(target, update.node)
      },
      UnaryExpression(unary) {
        const target = unary.get('argument')
        if (unary.node.operator === 'delete' && target.isMemberExpression()) report(target, unary.node)
      },
    })

    function report(target: NodePath<t.MemberExpression>, node: t.Node): void {
      const object = target.get('object')
      const signal = signalBehind(source, object)
      // `input.get().value = ''` is fine for an element, so only speak up about our own data.
      if (!signal || !holdsPlainData(source, object)) return
      findings.push({
        node,
        message: `This changes the value inside "${signal}", but nothing updates: it is still the same object.`,
        help: `Set a changed copy: ${signal}.set({ ...${signal}.get(), … }).`,
      })
    }
    yield* findings
  },
}

/** The text of the signal whose value this is: `tasks.get()`, or a variable that holds it. */
function signalBehind(source: Source, value: NodePath): string | undefined {
  const read = readBehind(value)
  return read && textOf(source, read.callee.object)
}

function readBehind(value: NodePath): (t.CallExpression & { callee: t.MemberExpression }) | undefined {
  if (isSignalRead(value.node)) return value.node
  if (!value.isIdentifier()) return undefined
  const binding = value.scope.getBinding(value.node.name)
  if (!binding?.constant || !binding.path.isVariableDeclarator()) return undefined
  const { id, init } = binding.path.node
  return t.isIdentifier(id) && isSignalRead(init) ? init : undefined
}

/** Whether the signal was created here with an array or an object of our own. */
function holdsPlainData(source: Source, value: NodePath): boolean {
  const signal = readBehind(value)?.callee.object
  if (!t.isIdentifier(signal)) return false
  const variable = value.scope.getBinding(signal.name)?.path
  if (!variable?.isVariableDeclarator()) return false
  const created = variable.get('init') as NodePath
  if (!source.isCallTo(created, 'signal')) return false
  const [initial] = created.node.arguments
  return t.isArrayExpression(initial) || t.isObjectExpression(initial)
}

function changedByMethod(source: Source, call: NodePath<t.CallExpression>, signal: string, method: string): Finding {
  const copying = COPYING[method]
  const isStatement = call.parentPath.isExpressionStatement()
  return {
    node: call.node,
    message: `${method}() changes the array inside "${signal}", but nothing updates: it is still the same array.`,
    help:
      copying && !isStatement
        ? `Use ${copying}(), which returns a changed copy.`
        : `Set a new array: ${signal}.set(${exampleFor(signal, method)}).`,
    ...fixFor(source, call, signal, method, isStatement),
  }
}

function exampleFor(signal: string, method: string): string {
  if (method === 'push') return `[...${signal}.get(), …]`
  if (method === 'unshift') return `[…, ...${signal}.get()]`
  return `${signal}.get().${COPYING[method] ?? 'slice'}(…)`
}

function fixFor(
  source: Source,
  call: NodePath<t.CallExpression>,
  signal: string,
  method: string,
  isStatement: boolean,
): { fix?: Edit } {
  const { callee, arguments: args, start, end } = call.node
  // With a variable in between, `list.push(…)` can be part of something larger.
  if (!t.isMemberExpression(callee) || !isSignalRead(callee.object)) return {}

  const copying = COPYING[method]
  if (copying) {
    const changed = `${signal}.get().${copying}(${args.map((arg) => textOf(source, arg)).join(', ')})`
    if (isStatement) return { fix: { start: start!, end: end!, text: `${signal}.set(${changed})` } }
    // `splice` returns what it removed and not the array.
    return method === 'splice' ? {} : { fix: { start: start!, end: end!, text: changed } }
  }
  if (!isStatement || args.length === 0) return {}
  const added = args.map((arg) => textOf(source, arg)).join(', ')
  if (method === 'push') return { fix: { start: start!, end: end!, text: `${signal}.set([...${signal}.get(), ${added}])` } }
  if (method === 'unshift') return { fix: { start: start!, end: end!, text: `${signal}.set([${added}, ...${signal}.get()])` } }
  return {}
}
