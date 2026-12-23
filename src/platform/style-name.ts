/** All style classes start with this, so that one component's styles can stop at the next. */
const PREFIX = 'dawnwing-'

/** The class for styles: the same text always gets the same short name. */
export const styleName = (text: string) => PREFIX + hash(text)

/** Limits styles to the element with this class and what is inside, up to the next that has its own. */
export const scopeStyles = (name: string, text: string) => `@scope (.${name}) to (:scope [class*="${PREFIX}"]) {${text}}`

/** FNV-1a, twice for 64 bits. */
function hash(text: string): string {
  let a = 0x811c9dc5
  let b = 0x1b873593
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    a = Math.imul(a ^ code, 0x01000193)
    b = Math.imul(b ^ code, 0x01000197)
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36)
}
