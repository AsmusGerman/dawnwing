import { component, computed, each, effect, resource, selector, signal } from 'dawnwing'
import { byFolder, findLine, type Example, type Note, type SourceFile } from './examples.model'
import styles from './Reader.css?scoped'
import { fetchSources } from './sources.api'

/** The code of an example: where to begin, all of its files, and the one that is open. */
export const Reader = component<{ example: Example }>(({ example }) => {
  const sources = resource(() => example.get().name, fetchSources)
  return (
    <div class={styles}>
      <sources.loading>
        <p class="message">Loading the code…</p>
      </sources.loading>
      <sources.error>
        <p class="message" role="alert">
          The code did not load.{' '}
          <button type="button" onClick={sources.refetch}>
            Try again
          </button>
        </p>
      </sources.error>
      <sources.data>{(files) => <Files example={example.get()} files={files.get()} />}</sources.data>
    </div>
  )
})

const Files = component<{ example: Example; files: SourceFile[] }>(({ example, files }) => {
  const place = signal<{ path: string; line?: number }>({ path: 'App.tsx' })
  const file = computed(() => files.get().find(({ path }) => path === place.get().path)!)
  const folders = each(
    () => byFolder(files.get()),
    ({ folder }) => folder,
  )
  const notes = each(
    () => example.get().notes,
    ({ title }) => title,
  )
  const isOpen = selector(() => place.get().path)

  const show = (note: Note) => {
    const target = files.get().find(({ path }) => path === note.file)!
    place.set({ path: target.path, line: findLine(target, note.line) })
  }

  return (
    <>
      <div class="intro">
        <p>{example.get().about}</p>
        <ul>
          <notes.items>
            {(note) => (
              <li>
                <button type="button" onClick={() => show(note.get())}>
                  {note.get().title}
                </button>
                <span>{note.get().text}</span>
              </li>
            )}
          </notes.items>
        </ul>
      </div>
      <nav aria-label="Files">
        <folders.items>
          {(group) => <Folder name={group.get().folder} files={group.get().files} isOpen={isOpen} onOpen={(path) => place.set({ path })} />}
        </folders.items>
      </nav>
      <Lines file={file.get()} line={place.get().line} />
    </>
  )
})

const Folder = component<{ name: string; files: SourceFile[]; isOpen: (path: string) => boolean; onOpen: (path: string) => void }>(
  ({ name, files, isOpen, onOpen }) => {
    const list = each(
      () => files.get(),
      ({ path }) => path,
    )
    return (
      <div class="folder">
        {name.get() ? <b>{name.get()}/</b> : null}
        <list.items>
          {(file) => (
            <button type="button" aria-current={isOpen.get()(file.get().path) ? 'true' : undefined} onClick={() => onOpen(file.get().path)}>
              {file.get().path.slice(file.get().path.lastIndexOf('/') + 1)}
            </button>
          )}
        </list.items>
      </div>
    )
  },
)

const Lines = component<{ file: SourceFile; line?: number }>(({ file, line }) => {
  const show = (list: HTMLElement) =>
    effect(() => {
      // Our own code, colored while the site was built. As one piece, thousands of lines are no work.
      list.innerHTML = file.get().lines.map((html) => `<li>${html || ' '}</li>`).join('')
      const marked = list.children[line.get() ?? -1] as HTMLElement | undefined
      marked?.classList.add('marked')
      list.scrollTop = marked ? marked.offsetTop - list.offsetTop - list.clientHeight / 4 : 0
      // On a phone, the code is further down than the note.
      if (marked) list.scrollIntoView({ block: 'nearest' })
    })
  return <ol tabindex={0} aria-label={file.get().path} ref={show} />
})
