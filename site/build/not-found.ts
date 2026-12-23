/**
 * Writes 404.html, which simple web servers send for every address without a file. For a page inside of
 * an example, such as /live/shop/products/1, it starts that example. For all others, it starts the site.
 */
import { readFileSync, writeFileSync } from 'node:fs'

const dist = new URL('../dist/', import.meta.url)
const base = process.env.BASE ?? '/'
const html = readFileSync(new URL('index.html', dist), 'utf8')
const tag = /<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/
const site = tag.exec(html)?.[1]
if (!site) throw new Error('There is no script in index.html.')

const start = `<script>
  const base = ${JSON.stringify(base)}
  const example = /^live\\/[a-z-]+\\//.exec(location.pathname.slice(base.length))
  if (example) {
    fetch(base + example[0]).then((answer) => answer.text()).then((page) => {
      document.open()
      document.write(page)
      document.close()
    })
  } else {
    import(${JSON.stringify(site)})
  }
</script>`
writeFileSync(new URL('404.html', dist), html.replace(tag, () => start))
