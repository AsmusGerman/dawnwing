/** What the server of the demo does. */
export type Answer = 'loading' | 'ready' | 'empty' | 'failed'

export interface Person {
  id: number
  name: string
  job: string
}

/** The tags that show something, for each answer of the server. */
const SHOWN: Record<Answer, string[]> = {
  loading: ['crew.loading'],
  ready: ['crew.data', 'people.items'],
  empty: ['crew.data', 'people.empty'],
  failed: ['crew.error'],
}
/** What is inside of a tag that shows something, but does not itself. */
const HIDDEN: Record<Answer, string[]> = { loading: [], ready: ['people.empty'], empty: ['people.items'], failed: [] }

/** Which lines are on the page now. `lines` is plain text. */
export function shownLines(lines: string[], answer: Answer): Set<number> {
  const shown = new Set(SHOWN[answer].flatMap((tag) => linesOf(lines, tag)))
  for (const line of HIDDEN[answer].flatMap((tag) => linesOf(lines, tag))) shown.delete(line)
  return shown
}

/** From each opening tag to the end of it, wherever it is used. */
function linesOf(lines: string[], tag: string): number[] {
  const found: number[] = []
  let isInside = false
  lines.forEach((line, index) => {
    if (line.includes(`<${tag}>`)) isInside = true
    if (isInside) found.push(index)
    if (line.includes(`</${tag}>`)) isInside = false
  })
  return found
}
