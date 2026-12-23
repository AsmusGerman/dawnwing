import { component, css, onCleanup, signal } from 'dawnwing'

const styles = css`
  :scope {
    display: inline-flex;
    max-width: 100%;
    background: var(--ink);
    color: var(--paper);
  }
  code {
    padding: 0.75rem 1.1rem;
    font: clamp(0.8125rem, 3.6vw, 1rem) / 1.5 var(--mono);
    align-self: center;
  }
  button {
    min-width: 6rem;
    border: 0;
    background: var(--dawn);
    color: var(--ink);
    font: inherit;
    font-weight: 700;
    cursor: pointer;
  }
`
const COMMAND = 'npm create dawnwing@alpha'

/** The one line that starts a project. */
export const Command = component(() => {
  const label = signal('Copy')
  let timer: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => clearTimeout(timer))

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(COMMAND)
      label.set('Copied')
    } catch {
      label.set('Not allowed')
    }
    clearTimeout(timer)
    timer = setTimeout(() => label.set('Copy'), 2000)
  }

  return (
    <div class={styles}>
      <code>{COMMAND}</code>
      <button type="button" onClick={copy} aria-live="polite">
        {label.get()}
      </button>
    </div>
  )
})
