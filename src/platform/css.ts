import { scopeStyles, styleName } from './style-name'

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
  const name = styleName(text)

  // There is no page when this module is loaded on a server or by a build tool.
  if (!added.has(name) && typeof document !== 'undefined') {
    added.add(name)
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(scopeStyles(name, text))
    document.adoptedStyleSheets.push(sheet)
  }
  return name
}
