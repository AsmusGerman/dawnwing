import { component, css, type Renderable } from 'dawnwing'

const styles = css`
  :scope {
    position: absolute;
    inset: 0;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 0.75rem;
    padding: 1.5rem;
    background: var(--veil);
    color: var(--on-veil);
    text-align: center;
  }
  h2 {
    margin: 0;
    font-size: clamp(2rem, 7vw, 3.25rem);
    font-weight: 800;
    line-height: 1.05;
    letter-spacing: -0.03em;
  }
  p {
    margin: 0;
    max-width: 34ch;
    font-size: 1.0625rem;
    line-height: 1.5;
  }
  button {
    margin-top: 0.75rem;
    border: 0;
    border-radius: 999px;
    padding: 0.8rem 1.75rem;
    background: var(--action);
    color: var(--on-action);
    font: inherit;
    font-size: 1.0625rem;
    font-weight: 700;
    cursor: pointer;
  }
  button:focus-visible {
    outline: 3px solid var(--on-veil);
    outline-offset: 3px;
  }
`

/** What a game says between two rounds, with the one thing to do next. */
export const Notice = component<{ title: string; action: string; onAction: () => void; children: Renderable }>(
  ({ title, action, onAction, children }) => (
    <div class={styles} role="dialog" aria-label={title.get()}>
      <h2>{title.get()}</h2>
      {children}
      <button type="button" onClick={onAction}>
        {action.get()}
      </button>
    </div>
  ),
)
