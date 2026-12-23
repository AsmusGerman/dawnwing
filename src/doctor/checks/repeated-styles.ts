import type { NodePath } from '@babel/core'
import type { Check, Finding } from '../check.ts'
import type { FunctionPath, Source } from '../source.ts'

/** Styles belong to the file. In a component, they are worked out again for each one on the page. */
export const repeatedStyles: Check = {
  name: 'repeated-styles',
  *run(source) {
    const findings: Finding[] = []
    source.program.traverse({
      TaggedTemplateExpression(template) {
        const { tag, quasi } = template.node
        if (tag.type !== 'Identifier' || !source.isImported(tag.name, 'css') || !isInComponent(source, template)) return
        findings.push({
          node: template.node,
          message:
            quasi.expressions.length > 0
              ? 'These styles are made again for each component. Each new value adds a style sheet that is never removed.'
              : 'These styles are worked out again for each component, with the same result.',
          help: 'Move css`…` out of the component. For a value that changes, use style={{ "--size": size.get() }} and var(--size).',
        })
      },
    })
    yield* findings
  },
}

function isInComponent(source: Source, path: NodePath): boolean {
  let fn: FunctionPath | null = path.getFunctionParent()
  while (fn && source.roleOf(fn) === 'other') fn = fn.getFunctionParent()
  return fn !== null
}
