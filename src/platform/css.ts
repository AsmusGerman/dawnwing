/** All style classes start with this, so that one component's styles can stop at the next. */
const PREFIX = 'dawnwing-'

const added = new Set<string>()

/**
 * Styles that apply to one component only. Returns a class name: put it on the root element.
 *
 * They reach everything inside that element, up to the next element with styles of its own.
 * `:scope` is the root element itself.
 *
 * ```tsx
 * const styles = css`
 *   :scope { padding: 1rem }
 *   button { color: teal }
 * `
 *
 * const Card = component(() => <section class={styles}>…</section>)
 * ```
 *
 * The text is fixed. For values that change, use a custom property:
 * `style={{ '--size': size.get() }}`.
 */
export function css(strings: TemplateStringsArray, ...values: (string | number)[]): string {
  const text = String.raw({ raw: strings.raw }, ...values)
  const name = PREFIX + hash(text)

  // There is no page when this module is loaded on a server or by a build tool.
  if (!added.has(name) && typeof document !== 'undefined') {
    added.add(name)
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(`@scope (.${name}) to (:scope [class*="${PREFIX}"]) {${text}}`)
    document.adoptedStyleSheets.push(sheet)
  }
  return name
}

/** FNV-1a, twice for 64 bits: the same text always gets the same short name. */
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
