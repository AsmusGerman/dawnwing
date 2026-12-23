import { component, type Renderable } from 'dawnwing'
import styles from './Notice.css?scoped'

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
