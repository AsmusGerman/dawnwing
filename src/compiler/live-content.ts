import { types as t, type NodePath, type PluginObj } from '@babel/core'

/**
 * Two corrections around the JSX compiler, so that content stays up to date and is created in
 * the right scope.
 *
 * **Before it:** in `<tasks.items>{(task) => task.get().done ? <Done /> : <Open />}</tasks.items>`
 * the function runs once per row, so the choice would never change. The compiler only makes
 * expressions inside JSX live, so we put the returned expression in a fragment: `<>{…}</>`.
 *
 * **After it:** the compiler wraps both conditions and content in `memo`. That is right for a
 * condition, whose answer we want to remember. Content must run where it is shown, so that what
 * it creates is cleaned up. There we keep only the function.
 */
export function liveContent(): PluginObj {
  return {
    name: 'dawnwing-live-content',
    visitor: {
      Program: {
        enter(program) {
          program.traverse({
            JSXOpeningElement({ node }) {
              // Preserve component props, custom element properties and spread precedence.
              if (!t.isJSXIdentifier(node.name) || !/^[a-z][a-z0-9]*$/.test(node.name.name)) return
              if (node.attributes.some(attr => t.isJSXSpreadAttribute(attr))) return
              for (const attr of node.attributes) {
                if (!t.isJSXAttribute(attr) || !t.isJSXIdentifier(attr.name)) continue
                if (t.isJSXExpressionContainer(attr.value)) {
                  const value = unwrapTypes(attr.value.expression)
                  if (/^on[A-Z]/.test(attr.name.name) && (t.isArrowFunctionExpression(value) || t.isFunctionExpression(value))) {
                    attr.value.expression = value
                  }
                }
                if (!/^(?:id|title|class|data-[a-z0-9-]+|aria-[a-z0-9-]+)$/.test(attr.name.name)) continue
                if (!t.isJSXExpressionContainer(attr.value)) continue
                const value = unwrapTypes(attr.value.expression)
                if (t.isStringLiteral(value) || t.isNumericLiteral(value)) attr.value.expression = value
                if (!t.isTemplateLiteral(value)) continue
                const literal = foldTemplate(value)
                // Leave escaping, multiline values and entities to the expression path.
                if (literal && /^[a-zA-Z0-9 _.:/-]+$/.test(literal.value)) attr.value = literal
              }
            },
            JSXExpressionContainer(container) {
              if (!container.parentPath.isJSXElement()) return
              const value = unwrapTypes(container.node.expression)
              if (t.isStringLiteral(value) || t.isNumericLiteral(value)) container.node.expression = value
              const child = container.get('expression')
              if (child.isArrowFunctionExpression() || child.isFunctionExpression()) makeLive(child)
            },
          })
        },
        exit(program) {
          program.traverse({
            CallExpression(call) {
              const [calculate] = call.node.arguments
              if (!t.isIdentifier(call.node.callee, { name: '_$memo' }) || !t.isExpression(calculate)) return
              if (!isCondition(call)) call.replaceWith(calculate)
            },
          })
        },
      },
    },
  }
}

/** Conditions are asked right away, `memo(…)() ? a : b`, or kept in a variable to ask later. */
function isCondition(memo: NodePath<t.CallExpression>): boolean {
  return memo.parentPath.isVariableDeclarator() || (memo.parentPath.isCallExpression() && memo.key === 'callee')
}

function makeLive(fn: NodePath<t.ArrowFunctionExpression | t.FunctionExpression>): void {
  const { body } = fn.node
  if (t.isExpression(body)) {
    fn.node.body = live(body)
    return
  }
  fn.traverse({
    Function: (inner) => inner.skip(),
    ReturnStatement({ node }) {
      if (node.argument) node.argument = live(node.argument)
    },
  })
}

function live(expression: t.Expression): t.Expression {
  // One by one, so that a change in one item does not create the others again.
  if (t.isArrayExpression(expression)) {
    const items = expression.elements.map((item) => (t.isExpression(item) ? live(item) : item))
    return t.arrayExpression(items)
  }
  if (t.isTemplateLiteral(expression)) return foldTemplate(expression) ?? wrap(expression)
  if (!mayReadSignals(expression)) return expression
  return wrap(expression)
}

// Never evaluate calls, bindings, or objects whose coercion can read a signal.
function foldTemplate(template: t.TemplateLiteral): t.StringLiteral | undefined {
  let text = template.quasis[0]!.value.cooked
  if (text == null) return
  for (const [i, part] of template.expressions.entries()) {
    const tail = template.quasis[i + 1]!.value.cooked
    if (tail == null) return
    if (t.isNullLiteral(part)) text += 'null'
    else if (t.isStringLiteral(part) || t.isNumericLiteral(part) || t.isBooleanLiteral(part)) text += String(part.value)
    else return
    text += tail
  }
  return t.stringLiteral(text)
}

function wrap(expression: t.Expression): t.Expression {
  return t.jsxFragment(t.jsxOpeningFragment(), t.jsxClosingFragment(), [t.jsxExpressionContainer(expression)])
}

/** Tags are live already, and names and literals have nothing to read. */
function mayReadSignals(expression: t.Expression): boolean {
  // Type-only wrappers cannot introduce reads. Keep the original node for TypeScript.
  if (t.isTSAsExpression(expression) || t.isTSSatisfiesExpression(expression) || t.isTSNonNullExpression(expression)) {
    return mayReadSignals(expression.expression)
  }
  if (t.isTemplateLiteral(expression)) return expression.expressions.length > 0
  return !(
    t.isJSX(expression) ||
    t.isLiteral(expression) ||
    t.isIdentifier(expression) ||
    t.isFunction(expression)
  )
}

// Expose only forms the JSX compiler can classify without evaluating user code.
function unwrapTypes(node: t.Expression | t.JSXEmptyExpression): t.Expression | t.JSXEmptyExpression {
  while (t.isTSAsExpression(node) || t.isTSSatisfiesExpression(node) || t.isTSNonNullExpression(node)) {
    node = node.expression
  }
  return node
}
