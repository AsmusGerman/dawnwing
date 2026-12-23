import { component, css } from 'dawnwing'
import { routes } from './routes'

const styles = css`
  :scope {
    display: grid;
    place-content: center;
    min-height: 100dvh;
    padding: 1rem;
    background: var(--wing);
    text-align: center;
  }
  h1 {
    margin: 0;
    font-size: 2.5rem;
  }
`

export const NotFound = component(() => (
  <main class={styles}>
    <h1>There is nothing here</h1>
    <p>
      <a href={routes.home()}>Go to the start</a>
    </p>
  </main>
))
