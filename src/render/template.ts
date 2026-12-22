/** Parses `html` once and returns a function that makes copies of it. */
export function template(html: string, importNode = false, isSVG = false, isMathML = false): () => Node {
  let original: Node | undefined
  return () => {
    original ??= parse(html, isSVG || isMathML)
    // Custom elements inside a template only come to life when they are imported.
    return importNode ? document.importNode(original, true) : original.cloneNode(true)
  }
}

/** For part of an SVG, such as `<path>`, the compiler adds the `<svg>` that parsing it needs. */
function parse(html: string, isWrapped: boolean): Node {
  const element = document.createElement('template')
  element.innerHTML = html
  const first = element.content.firstChild!
  return isWrapped ? first.firstChild! : first
}
