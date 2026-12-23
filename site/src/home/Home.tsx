import { component, effect, each } from 'dawnwing'
import { Demo } from '../demo/Demo'
import { examples } from '../examples/examples.model'
import mascot from '../mascot.svg'
import { routes } from '../routes'
import { Command } from './Command'
import styles from './Home.css?scoped'
import { pictures } from './pictures'

export const Home = component(() => {
  const all = each(
    () => examples,
    ({ name }) => name,
  )
  effect(() => {
    document.title = 'Dawnwing: describe your states once, place them anywhere'
  })

  return (
    <main class={styles}>
      <div class="sky">
        <header>
          <strong>Dawnwing</strong>
          <a href="#examples">Examples</a>
          <a href="https://github.com/AsmusGerman/dawnwing">Guides</a>
        </header>
        <div class="opening">
          <h1>Describe your states once. Place them anywhere.</h1>
          <p>
            A list is full or empty. Data is loading, ready or broken. In Dawnwing, each of those is a tag. It is a
            small UI library for TypeScript, about 9 kB, that updates only what changed.
          </p>
          <Command />
        </div>
        <img src={mascot} alt="" width="512" height="512" />
      </div>
      <div class="demo">
        <Demo />
      </div>

      <section id="examples">
        <h2>Four apps to try, and to read</h2>
        <p>Each one runs next to its code.</p>
        <div class="gallery">
          <all.items>
            {(example) => (
              <a href={routes.example({ name: example.get().name })}>
                <img src={pictures[example.get().name]} alt="" width="1200" height="750" loading="lazy" />
                <h3>{example.get().title}</h3>
                <span>{example.get().about}</span>
              </a>
            )}
          </all.items>
        </div>
      </section>
      <footer>
        <p>Dawnwing is an alpha: it is tested in Chromium, Firefox and WebKit, but it can still change. MIT license.</p>
      </footer>
    </main>
  )
})
