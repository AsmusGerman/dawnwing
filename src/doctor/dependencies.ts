import { isSignalRead, parse, textOf } from './source.ts'

interface Dependency {
  path: string
  line: number
  kind: string
  owner: string
  sources: string[]
}

/** Syntactic reads only. Never run user code or follow calls into other functions. */
export function dependencies(path: string, code: string): Dependency[] {
  const result: Dependency[] = []
  if (!code.includes('dawnwing')) return result
  const source = parse(path, code)
  source.calls(call => {
    if (!source.isCallTo(call, 'computed', 'effect')) return
    const [callback] = call.get('arguments')
    if (!callback?.isFunction()) return
    const sources = new Set<string>()
    callback.traverse({
      Function(inner) { inner.skip() },
      CallExpression({ node }) {
        if (isSignalRead(node)) sources.add(textOf(source, node.callee.object))
      },
    })
    if (!sources.size) return
    const parent = call.parentPath
    result.push({
      path,
      line: call.node.loc!.start.line,
      kind: source.isCallTo(call, 'computed') ? 'computed' : 'effect',
      owner: parent.isVariableDeclarator() ? textOf(source, parent.node.id) : '(anonymous)',
      sources: [...sources],
    })
  })
  return result
}
