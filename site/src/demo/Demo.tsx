import { component, computed, each, signal } from 'dawnwing'
import { Crew } from './Crew'
import crewLines from './Crew.tsx?highlighted'
import crewText from './Crew.tsx?raw'
import styles from './Demo.css?scoped'
import { shownLines, type Answer } from './demo.model'

const ANSWERS: { id: Answer; label: string }[] = [
  { id: 'loading', label: 'takes its time' },
  { id: 'ready', label: 'sends three people' },
  { id: 'empty', label: 'sends nobody' },
  { id: 'failed', label: 'fails' },
]
/** The interesting part starts here. What comes before is imports. */
const FIRST = crewText.split('\n').findIndex((line) => line.startsWith('export const Crew'))

/** The idea of the library, to play with: the states on the left, and where they show on the right. */
export const Demo = component(() => {
  const answer = signal<Answer>('ready')
  const shown = computed(() => shownLines(crewText.split('\n'), answer.get()))
  const lines = each(
    () => crewLines.map((html, index) => ({ html, index })).slice(FIRST),
    ({ index }) => index,
  )
  // Another one for each answer, to begin from the start.
  const crews = each(
    () => [answer.get()],
    (it) => it,
  )
  const choices = each(
    () => ANSWERS,
    ({ id }) => id,
  )

  return (
    <div class={styles}>
      <div class="controls" role="group" aria-label="What the server does">
        <span>The server</span>
        <choices.items>
          {(choice) => (
            <button type="button" aria-pressed={answer.get() === choice.get().id} onClick={() => answer.set(choice.get().id)}>
              {choice.get().label}
            </button>
          )}
        </choices.items>
      </div>
      <pre>
        <lines.items>
          {(line) => <code class={shown.get().has(line.get().index) && 'shown'} innerHTML={line.get().html || ' '} />}
        </lines.items>
      </pre>
      <div class="result" aria-live="polite">
        <crews.items>{(it) => <Crew answer={it.get()} />}</crews.items>
      </div>
    </div>
  )
})
