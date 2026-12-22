import { types as t, type NodePath } from '@babel/core'
import type { Check, Finding } from '../check.ts'
import { propertyName, type CallPath, type FunctionPath, type Source } from '../source.ts'

/** What outlives a component unless it is stopped, and what stops it. */
const STOPS: Record<string, string> = {
  setInterval: 'clearInterval',
  addEventListener: 'removeEventListener',
  WebSocket: 'close',
  EventSource: 'close',
  ResizeObserver: 'disconnect',
  IntersectionObserver: 'disconnect',
  MutationObserver: 'disconnect',
}
const PAGE_WIDE = new Set(['window', 'document', 'globalThis', 'self'])

export const neverCleaned: Check = {
  name: 'never-cleaned',
  *run(source) {
    const findings: Finding[] = []
    const visit = (path: CallPath | NodePath<t.NewExpression>) => {
      const started = whatStarts(path)
      const fn = path.getFunctionParent()
      if (!started || !fn || !isSetup(source, fn) || isStopped(source, fn, STOPS[started]!)) return
      findings.push({
        node: path.node,
        message: `${started} goes on after the component is gone, because nothing stops it.`,
        help: `Add onCleanup(() => …) that calls ${STOPS[started]}.`,
      })
    }
    source.program.traverse({ CallExpression: visit, NewExpression: visit })
    yield* findings
  },
}

function whatStarts(path: CallPath | NodePath<t.NewExpression>): string | undefined {
  const { callee } = path.node
  if (t.isIdentifier(callee)) {
    // Someone's own function can have the same name.
    if (!Object.hasOwn(STOPS, callee.name) || path.scope.hasBinding(callee.name, true)) return undefined
    return callee.name === 'addEventListener' && stopsItself(path.node.arguments) ? undefined : callee.name
  }
  // Listeners on elements of the component disappear with them. Those on the page do not.
  const isListener = t.isMemberExpression(callee) && propertyName(callee) === 'addEventListener'
  if (!isListener || !t.isIdentifier(callee.object) || !PAGE_WIDE.has(callee.object.name)) return undefined
  return stopsItself(path.node.arguments) ? undefined : 'addEventListener'
}

/** `{ once: true }`, or `{ signal }` that someone aborts. */
function stopsItself(args: t.Node[]): boolean {
  const options = args[2]
  if (options === undefined || t.isBooleanLiteral(options)) return false
  if (!t.isObjectExpression(options)) return true
  return options.properties.some(
    (property) => !t.isObjectProperty(property) || (t.isIdentifier(property.key) && /^(once|signal)$/.test(property.key.name)),
  )
}

function isSetup(source: Source, fn: FunctionPath): boolean {
  const role = source.roleOf(fn)
  return role === 'component' || role === 'effect' || role === 'render'
}

/** Looks in all of the function: the cleanup can be anywhere in it, or in a helper. */
function isStopped(source: Source, fn: FunctionPath, stop: string): boolean {
  let stopped = false
  fn.traverse({
    Identifier(name) {
      if (name.node.name === stop) stopped = true
    },
    CallExpression(call) {
      // `onCleanup(stop)`: we cannot see what it does, so we trust it.
      if (source.isCallTo(call, 'onCleanup') && !t.isFunction(call.node.arguments[0])) stopped = true
    },
  })
  return stopped
}
