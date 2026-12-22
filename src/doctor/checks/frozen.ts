import { types as t, type NodePath } from '@babel/core'
import type { Check, Finding } from '../check.ts'
import { isEventAttribute, isSignalRead, readsSignal, textOf, type FunctionPath, type Source } from '../source.ts'

/**
 * Components, and functions between tags, run once. What they decide or calculate directly from a
 * signal stays as it was at that moment.
 */

function functionsThatRunOnce(source: Source): { fn: FunctionPath; isComponent: boolean }[] {
  const found: { fn: FunctionPath; isComponent: boolean }[] = []
  source.functions((fn) => {
    const role = source.roleOf(fn)
    if (role === 'component' || role === 'render') found.push({ fn, isComponent: role === 'component' })
  })
  return found
}

export const frozenChoice: Check = {
  name: 'frozen-choice',
  *run(source) {
    for (const { fn, isComponent } of functionsThatRunOnce(source)) {
      const findings: Finding[] = []
      const early = (test: NodePath, statement: NodePath) => {
        if (!readsSignal(test) || isUntracked(source, test) || !returnsSomething(statement)) return
        findings.push({
          node: test.node,
          message: `This is decided once. If ${readIn(source, test)} changes later, the page stays as it is.`,
          help: 'Choose inside the tags: return <>{condition ? <A /> : <B />}</>, or use when() or match().',
        })
      }
      const returned = (value: NodePath) => {
        // Between tags, the compiler already keeps what is returned up to date.
        if (!isComponent || !choosesBySignal(value)) return
        findings.push({
          node: value.node,
          message: `This is decided once. If ${readIn(source, value)} changes later, the page stays as it is.`,
          help: 'Put it inside a tag: return <>{…}</>.',
          fix: { start: value.node.start!, end: value.node.end!, text: `<>{${textOf(source, value.node)}}</>` },
        })
      }

      const body = fn.get('body') as NodePath
      if (body.isExpression()) returned(body)
      else {
        body.traverse({
          Function: (inner) => inner.skip(),
          IfStatement: (statement) => early(statement.get('test'), statement),
          SwitchStatement: (statement) => early(statement.get('discriminant'), statement),
          ReturnStatement(statement) {
            const value = statement.get('argument') as NodePath
            if (value.node) returned(value)
          },
        })
      }
      yield* findings
    }
  },
}

/** `x.get() ? a : b` and `x.get() && a`, but not a tag that has such a thing inside. */
function choosesBySignal(value: NodePath): boolean {
  if (value.isConditionalExpression()) return readsSignal(value.get('test'))
  return value.isLogicalExpression() && readsSignal(value.get('left'))
}

function returnsSomething(statement: NodePath): boolean {
  let found = false
  statement.traverse({
    Function: (inner) => inner.skip(),
    ReturnStatement(inner) {
      found = true
      inner.stop()
    },
  })
  return found
}

export const frozenValue: Check = {
  name: 'frozen-value',
  *run(source) {
    for (const { fn } of functionsThatRunOnce(source)) {
      const variables: NodePath<t.VariableDeclarator>[] = []
      fn.traverse({
        Function: (inner) => inner.skip(),
        VariableDeclarator: (variable) => void variables.push(variable),
      })

      for (const variable of variables) {
        const { id } = variable.node
        const value = variable.get('init') as NodePath
        if (!t.isIdentifier(id) || !value.node || !readsSignal(value) || createsSomething(value)) continue

        const uses = variable.scope.getBinding(id.name)?.referencePaths ?? []
        const shown = uses.find((use) => isShown(source, use, fn) && (isDerived(value) || isWholeExpression(use)))
        if (!shown) continue
        yield {
          node: variable.node,
          message: `"${id.name}" is calculated once, and then shown. It does not follow ${readIn(source, value)}.`,
          help: `Make it a signal: const ${id.name} = computed(() => ${shorten(textOf(source, value.node))}), and show ${id.name}.get().`,
        }
      }
    }
  },
}

/** `signal(start.get())` uses the value to begin with, and `untracked(…)` says that it is on purpose. */
function createsSomething(value: NodePath): boolean {
  return value.isNewExpression() || value.isAwaitExpression() || isLibraryCall(value)
}

function isLibraryCall(value: NodePath): boolean {
  if (!value.isCallExpression() || !t.isIdentifier(value.node.callee)) return false
  const binding = value.scope.getBinding(value.node.callee.name)?.path
  return Boolean(binding?.isImportSpecifier() && /^dawnwing(\/|$)/.test((binding.parent as t.ImportDeclaration).source.value))
}

function isUntracked(source: Source, test: NodePath): boolean {
  if (source.isCallTo(test, 'untracked')) return true
  return test.isUnaryExpression() && isUntracked(source, test.get('argument'))
}

/** Only reads, operators and methods of the value itself: surely a value and not, say, a store. */
function isDerived(value: NodePath): boolean {
  let derived = true
  const visit = (call: NodePath<t.CallExpression>) => {
    if (isSignalRead(call.node)) return
    let root: t.Node = call.node.callee
    while (t.isMemberExpression(root) || (t.isCallExpression(root) && !isSignalRead(root))) {
      root = t.isMemberExpression(root) ? root.object : root.callee
    }
    if (!isSignalRead(root)) derived = false
  }
  if (value.isCallExpression()) visit(value)
  value.traverse({ Function: (inner) => inner.skip(), CallExpression: visit })
  return derived
}

function isWholeExpression(use: NodePath): boolean {
  return use.parentPath?.isJSXExpressionContainer() ?? false
}

/** Between tags or in an attribute, and not in a function that runs later and reads it then. */
function isShown(source: Source, use: NodePath, setup: FunctionPath): boolean {
  let inTags = false
  for (let path: NodePath | null = use; path && path.node !== setup.node; path = path.parentPath) {
    if (path.isJSXAttribute() && isEventAttribute(path.node)) return false
    if (path.isJSXExpressionContainer()) inTags = true
    if (path.isFunction() && source.roleOf(path) !== 'render') return false
  }
  return inTags
}

/** The first signal that is read, as people wrote it. */
function readIn(source: Source, path: NodePath): string {
  let read: t.Node | undefined = isSignalRead(path.node) ? path.node : undefined
  path.traverse({
    CallExpression(call) {
      if (!read && isSignalRead(call.node)) read = call.node
    },
  })
  return read ? textOf(source, read) : 'the signal'
}

function shorten(text: string): string {
  const line = text.replace(/\s+/g, ' ')
  return line.length > 50 ? `${line.slice(0, 47)}…` : line
}
