import { types as t, type NodePath } from '@babel/core'
import type { Tools } from './check.ts'
import type { Source } from './source.ts'

/** Something written in the code, and the file that it is in. */
export interface Written {
  source: Source
  node: t.Node
}

/**
 * What an expression stands for. A name leads to where it is declared, in this file or in the one
 * that it is imported from. Undefined if we cannot see that.
 */
export function resolveValue(source: Source, expression: NodePath, tools: Tools): Written | undefined {
  const node = withoutTypes(expression.node)
  if (!t.isIdentifier(node)) return { source, node }

  const binding = expression.scope.getBinding(node.name)?.path
  if (binding?.isImportSpecifier()) {
    const { imported } = binding.node
    const file = tools.open(source.path, (binding.parent as t.ImportDeclaration).source.value)
    return file && declared(file, file.program, t.isIdentifier(imported) ? imported.name : imported.value)
  }
  return declared(source, expression, node.name)
}

function declared(source: Source, from: NodePath, name: string): Written | undefined {
  const binding = from.scope.getBinding(name)
  if (!binding) {
    const found = findEnum(source, name)
    return found && { source, node: found }
  }
  // A `let` can have another value by now.
  if (!binding?.constant) return undefined
  const { node } = binding.path
  return t.isVariableDeclarator(node) && node.init ? { source, node: withoutTypes(node.init) } : undefined
}

/** Babel does not count enums as variables. We look at the top of the file, where they usually are. */
function findEnum(source: Source, name: string): t.TSEnumDeclaration | undefined {
  for (const statement of source.program.node.body) {
    const node = t.isExportNamedDeclaration(statement) ? statement.declaration : statement
    if (t.isTSEnumDeclaration(node) && node.id.name === name) return node
  }
  return undefined
}

/** `[…] as const` and `{…} satisfies Cases` are still what they were. */
function withoutTypes(node: t.Node): t.Node {
  while (t.isTSAsExpression(node) || t.isTSSatisfiesExpression(node) || t.isTSNonNullExpression(node)) {
    node = node.expression
  }
  return node
}

/** The names in an object or an enum. Undefined if some of them are not written there. */
export function namesIn(node: t.Node): string[] | undefined {
  if (t.isTSEnumDeclaration(node)) {
    // Where they are depends on the version of Babel.
    const members = node.body?.members ?? node.members
    return members.map(({ id }) => (t.isIdentifier(id) ? id.name : id.value))
  }
  if (!t.isObjectExpression(node)) return undefined
  const names: string[] = []
  for (const property of node.properties) {
    if (!t.isObjectProperty(property) || property.computed) return undefined
    if (t.isIdentifier(property.key)) names.push(property.key.name)
    else if (t.isStringLiteral(property.key)) names.push(property.key.value)
    else return undefined
  }
  return names
}
