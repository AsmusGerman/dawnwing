import { component, signal } from 'dawnwing'
import { routes } from '../routes'
import type { Example } from './examples.model'
import styles from './ExamplePage.css?scoped'
import { Reader } from './Reader'

/** The example on one side, running, and its code on the other. */
export const ExamplePage = component<{ example: Example }>(({ example }) => {
  const address = () => `${import.meta.env.BASE_URL}live/${example.get().name}/`
  /** On a phone, there is only room for one of the two. */
  const side = signal<'live' | 'code'>('live')

  return (
    <main class={styles} data-side={side.get()}>
      <header>
        <a href={routes.home()}>Dawnwing</a>
        <h1>{example.get().title}</h1>
        <div class="sides" role="group" aria-label="What to show">
          <button type="button" aria-pressed={side.get() === 'live'} onClick={() => side.set('live')}>
            Try it
          </button>
          <button type="button" aria-pressed={side.get() === 'code'} onClick={() => side.set('code')}>
            Read it
          </button>
        </div>
        <a class="alone" href={address()} target="_blank">
          Open in its own tab
        </a>
      </header>
      <iframe src={address()} title={`${example.get().title}, running`} allow="autoplay" />
      <div class="code">
        <Reader example={example.get()} />
      </div>
    </main>
  )
})
