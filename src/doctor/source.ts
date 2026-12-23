import { parseSync, traverse, types as t, type NodePath } from '@babel/core'

export type FunctionPath = NodePath<t.Function>
export type CallPath = NodePath<t.CallExpression>

/** How a function is used, which decides when it runs. */
export type Role =
  /** The setup of a component: runs once. */
  | 'component'
  /** Between tags, `{(task) => …}`: runs once per row. */
  | 'render'
  /** Given to `effect` or `onMount`: runs in the scope of the component. */
  | 'effect'
  /** Given to an event, a timer or a promise: runs later, outside of any scope. */
  | 'later'
  | 'other'

/** One file, with what the checks need to know about the library. */
export class Source {
  constructor(
    readonly path: string,
    readonly code: string,
    readonly program: NodePath<t.Program>,
  ) {}

  /** Whether `path` calls one of these functions of the library, whatever name it was imported as. */
  isCallTo(path: NodePath, ...names: string[]): path is CallPath {
    if (!path.isCallExpression()) return false
    const { callee } = path.node
    return t.isIdentifier(callee) && names.includes(this.importedName(path, callee.name) ?? '')
  }

  /** Whether this name, at the top of the file, is that function of the library. */
  isImported(local: string, name: string): boolean {
    return this.importedName(this.program, local) === name
  }

  private importedName(path: NodePath, local: string): string | undefined {
    const specifier = path.scope.getBinding(local)?.path
    if (!specifier?.isImportSpecifier()) return undefined
    const from = (specifier.parent as t.ImportDeclaration).source.value
    if (from !== 'dawnwing' && !from.startsWith('dawnwing/')) return undefined
    const { imported } = specifier.node
    return t.isIdentifier(imported) ? imported.name : imported.value
  }

  calls(visit: (call: CallPath) => void): void {
    this.program.traverse({ CallExpression: visit })
  }

  functions(visit: (fn: FunctionPath) => void): void {
    this.program.traverse({ Function: visit })
  }

  roleOf(fn: FunctionPath): Role {
    const direct = this.roleAtUse(fn)
    if (direct !== 'other') return direct
    // `function save() {…}` or `const save = () => {…}`, used as `onClick={save}` further on.
    const { node, parent, parentPath } = fn
    const named = t.isFunctionDeclaration(node) ? node.id : t.isVariableDeclarator(parent) ? parent.id : undefined
    const uses = t.isIdentifier(named) ? (parentPath!.scope.getBinding(named.name)?.referencePaths ?? []) : []
    return uses.some((use) => this.roleAtUse(use) === 'later') ? 'later' : 'other'
  }

  private roleAtUse(fn: NodePath): Role {
    const parent = fn.parentPath
    if (!parent) return 'other'

    if (parent.isJSXExpressionContainer()) {
      if (parent.parentPath.isJSXElement()) return fn.isFunction() ? 'render' : 'other'
      return parent.parentPath.isJSXAttribute() && isEventAttribute(parent.parentPath.node) ? 'later' : 'other'
    }
    if (!parent.isCallExpression() || fn.listKey !== 'arguments') return 'other'
    const { callee } = parent.node
    if (this.isCallTo(parent, 'component')) return 'component'
    if (this.isCallTo(parent, 'effect', 'onMount')) return 'effect'

    const called = t.isIdentifier(callee) ? callee.name : t.isMemberExpression(callee) ? propertyName(callee) : undefined
    return called !== undefined && RUNS_LATER.has(called) ? 'later' : 'other'
  }
}

const RUNS_LATER = new Set(['addEventListener', 'setTimeout', 'setInterval', 'requestAnimationFrame', 'queueMicrotask', 'then', 'catch', 'finally'])

export function parse(path: string, code: string): Source {
  const isTypeScript = /\.[cm]?tsx?$/.test(path)
  // In a plain .ts file, `<T>value` is a type assertion and not a tag.
  const hasTags = !/\.[cm]?ts$/.test(path)
  const ast = parseSync(code, {
    filename: path,
    babelrc: false,
    configFile: false,
    parserOpts: { plugins: [...(hasTags ? (['jsx'] as const) : []), ...(isTypeScript ? (['typescript'] as const) : [])] },
  })!
  let program!: NodePath<t.Program>
  traverse(ast, {
    Program(path) {
      program = path
      path.stop()
    },
  })
  return new Source(path, code, program)
}

export function propertyName(node: t.MemberExpression | t.OptionalMemberExpression): string | undefined {
  if (!node.computed && t.isIdentifier(node.property)) return node.property.name
  return t.isStringLiteral(node.property) ? node.property.value : undefined
}

export function isEventAttribute(attribute: t.JSXAttribute): boolean {
  if (t.isJSXNamespacedName(attribute.name)) return attribute.name.namespace.name === 'on'
  return /^on[A-Z]/.test(attribute.name.name)
}

/** `something.get()`. Other things with a `get`, such as a Map, need an argument. */
export function isSignalRead(node: t.Node | null | undefined): node is t.CallExpression & { callee: t.MemberExpression } {
  return isMethodCall(node, 'get') && node.arguments.length === 0
}

export function isMethodCall(
  node: t.Node | null | undefined,
  name: string,
): node is t.CallExpression & { callee: t.MemberExpression } {
  return t.isCallExpression(node) && t.isMemberExpression(node.callee) && propertyName(node.callee) === name
}

/** Whether running this code reads a signal. What is inside a function does not run yet. */
export function readsSignal(path: NodePath): boolean {
  if (isSignalRead(path.node)) return true
  if (path.isFunction()) return false
  let found = false
  path.traverse({
    Function: (fn) => fn.skip(),
    CallExpression(call) {
      if (!isSignalRead(call.node)) return
      found = true
      call.stop()
    },
  })
  return found
}

export function textOf(source: Source, node: t.Node): string {
  return source.code.slice(node.start!, node.end!)
}
