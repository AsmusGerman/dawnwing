import { types as t, type NodePath } from '@babel/core'
import type { Check, Finding, Tools } from '../check.ts'
import { propertyName, type CallPath, type Source } from '../source.ts'

/** A source describes all its states, so we can see which ones are never shown. */
export const forgottenState: Check = {
  name: 'forgotten-state',
  *run(source, tools) {
    const calls: CallPath[] = []
    source.calls((call) => {
      if (source.isCallTo(call, 'resource', 'boundary', 'match', 'router', 'form')) calls.push(call)
    })
    for (const call of calls) {
      const used = usedStates(call)
      // It goes somewhere we cannot follow, such as a context. Then we cannot know.
      if (!used) continue
      if (source.isCallTo(call, 'resource')) yield* checkResource(call, used)
      else if (source.isCallTo(call, 'boundary')) yield* checkBoundary(call, used)
      else if (source.isCallTo(call, 'match')) yield* checkMatch(call, used)
      else if (source.isCallTo(call, 'form')) yield* checkForm(call, used)
      else yield* checkRouter(source, call, used, tools)
    }
  },
}

interface Used {
  name: string
  states: Set<string>
}

/** The names used on the result, `orders.data` and `<orders.data>`. Undefined if we cannot tell. */
function usedStates(call: CallPath): Used | undefined {
  const variable = call.parentPath
  if (!variable.isVariableDeclarator()) return undefined
  const { id } = variable.node

  if (t.isObjectPattern(id)) {
    const states = new Set<string>()
    for (const property of id.properties) {
      if (!t.isObjectProperty(property) || !t.isIdentifier(property.key)) return undefined
      states.add(property.key.name)
    }
    return { name: 'this source', states }
  }
  if (!t.isIdentifier(id)) return undefined

  // Exported: other files can show its states.
  if (variable.parentPath.parentPath?.isExportNamedDeclaration()) return undefined
  const uses = call.scope.getBinding(id.name)?.referencePaths ?? []
  if (uses.length === 0) return undefined

  const states = new Set<string>()
  for (const use of uses) {
    const state = stateAt(use)
    if (state === undefined) return undefined
    states.add(state)
  }
  return { name: id.name, states }
}

function stateAt(use: NodePath): string | undefined {
  const { parent } = use
  if (t.isJSXMemberExpression(parent) && parent.object === use.node) return parent.property.name
  if (t.isMemberExpression(parent) && parent.object === use.node) return propertyName(parent)
  return undefined
}

function* checkResource(call: CallPath, { name, states }: Used): Iterable<Finding> {
  if (states.has('error')) return
  yield {
    node: call.node,
    message: `"${name}" can fail, but its error is not shown anywhere.`,
    help: `Place <${name === 'this source' ? 'error' : `${name}.error`}> where people should see that loading failed.`,
  }
}

function* checkBoundary(call: CallPath, { name, states }: Used): Iterable<Finding> {
  if (states.has('failed')) return
  yield {
    node: call.node,
    message: `If something in "${name}" fails, it disappears without a word.`,
    help: `Place <${name === 'this source' ? 'failed' : `${name}.failed`}> to tell people what happened.`,
  }
}

function* checkForm(call: CallPath, { name, states }: Used): Iterable<Finding> {
  if (states.has('failed')) return
  yield {
    node: call.node,
    message: `Sending "${name}" can fail, but nobody would know.`,
    help: `Place <${name === 'this source' ? 'failed' : `${name}.failed`}> near the button that sends it.`,
  }
}

function* checkMatch(call: CallPath, { name, states }: Used): Iterable<Finding> {
  for (const argument of call.node.arguments.slice(1)) {
    if (!t.isStringLiteral(argument) || states.has(argument.value)) continue
    yield {
      node: argument,
      message: `"${name}" has the case "${argument.value}", but it is not shown anywhere.`,
      help: `Place <${name}.${argument.value}>, or remove the case.`,
    }
  }
}

function* checkRouter(source: Source, call: CallPath, { name, states }: Used, tools: Tools): Iterable<Finding> {
  const [routes] = call.get('arguments')
  if (!routes?.isIdentifier()) return
  for (const page of pagesOf(source, routes, tools) ?? []) {
    if (states.has(page)) continue
    yield {
      node: call.node,
      message: `The page "${page}" has an address, but it is not shown anywhere.`,
      help: `Place <${name}.${page}>, or remove it from the routes.`,
    }
  }
}

/** The names given to `defineRoutes`, in this file or in the one that they are imported from. */
function pagesOf(source: Source, routes: NodePath<t.Identifier>, tools: Tools): string[] | undefined {
  const binding = routes.scope.getBinding(routes.node.name)?.path
  if (binding?.isVariableDeclarator()) return pagesIn(source, binding)

  if (!binding?.isImportSpecifier()) return undefined
  const { imported } = binding.node
  const file = tools.open(source.path, (binding.parent as t.ImportDeclaration).source.value)
  const exported = file?.program.scope.getBinding(t.isIdentifier(imported) ? imported.name : imported.value)?.path
  return file && exported?.isVariableDeclarator() ? pagesIn(file, exported) : undefined
}

function pagesIn(source: Source, variable: NodePath<t.VariableDeclarator>): string[] | undefined {
  const value = variable.get('init') as NodePath
  if (!source.isCallTo(value, 'defineRoutes')) return undefined
  const [paths] = value.node.arguments
  if (!t.isObjectExpression(paths)) return undefined
  return paths.properties.flatMap((property) =>
    t.isObjectProperty(property) && t.isIdentifier(property.key) && !property.computed ? [property.key.name] : [],
  )
}
