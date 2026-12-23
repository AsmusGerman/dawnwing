import { computed, component, flush, mount, selector, signal, view, when, type ReadonlySignal } from 'dawnwing'

// No table updates in this workload. Consume each result so the reads cannot be elided.
function graphCycle(): void {
  const input = signal(0)
  const nodes = Array.from({ length: 1000 }, (_, i) => computed(() => input.get() + i))
  for (let pass = 0; pass < 5; pass++) {
    input.set(pass)
    let sum = 0
    for (const node of nodes) sum += node.get()
    if (sum !== 499500 + 1000 * pass) throw new Error('Stale computed graph')
  }
}
Object.assign(window, { graphCycle })

/** The page that the benchmark drives: a table of rows, as plain tags, as components, and with a `when` in each row. */

interface Row {
  id: number
  label: string
}

const rows = signal<Row[]>([])
const selected = signal(0)
const isEditing = signal(false)
const variant = location.hash.slice(1)

const TableRow = component<{ row: Row; isSelected: boolean }>(({ row, isSelected }) => (
  <tr class={isSelected.get() ? 'selected' : null}>
    <td>{row.get().id}</td>
    <td>
      <a onClick={() => selected.set(row.get().id)}>{row.get().label}</a>
    </td>
  </tr>
))

const plainRow = (row: ReadonlySignal<Row>) => (
  <tr class={selected.get() === row.get().id ? 'selected' : null}>
    <td>{row.get().id}</td>
    <td>
      <a onClick={() => selected.set(row.get().id)}>{row.get().label}</a>
    </td>
  </tr>
)

const rowWithStates = (row: ReadonlySignal<Row>) => {
  const editing = when(() => isEditing.get())
  return (
    <tr>
      <td>{row.get().id}</td>
      <td>
        <editing.yes><b>Edit</b></editing.yes>
        <editing.no><i>Read</i></editing.no>
      </td>
    </tr>
  )
}

const Table = component(() => {
  const chosen = variant === 'selector' ? selector(() => selected.get()) : undefined
  const Rows = view(() => rows.get(), (row) => row.id)
  return (
    <table>
      <tbody>
        <Rows>
          {variant === 'components'
            ? (row) => <TableRow row={row} isSelected={selected.get() === row.get().id} />
            : variant === 'states'
              ? rowWithStates
              : chosen
                ? (row) => (
                    <tr class={chosen(row.get().id) ? 'selected' : null}>
                      <td>{row.get().id}</td>
                      <td><a onClick={() => selected.set(row.get().id)}>{row.get().label}</a></td>
                    </tr>
                  )
                : plainRow}
        </Rows>
      </tbody>
    </table>
  )
})
const measureMount = location.search === '?mount'
if (!measureMount) mount(Table, document.body)

let nextId = 1
const create = (length: number): Row[] => Array.from({ length }, () => ({ id: nextId, label: `row ${nextId++}` }))

function update(change: (rows: Row[]) => Row[]): void {
  rows.set(change(rows.get()))
  flush()
}

/** Each step starts from 1,000 rows. `undo` is not measured. */
const steps: Record<string, { run(): void; undo?(): void; times: number }> = {
  'create 1,000': { run: () => update(() => create(1000)), undo: () => update(() => []), times: 9 },
  'replace 1,000': { run: () => update(() => create(1000)), times: 9 },
  'append 1,000': { run: () => update((all) => [...all, ...create(1000)]), undo: () => update((all) => all.slice(0, 1000)), times: 9 },
  'update every 10th': {
    run: () => update((all) => all.map((row, i) => (i % 10 ? row : { ...row, label: `${row.label}!` }))),
    times: 15,
  },
  select: {
    run: () => {
      selected.set(rows.get()[nextId++ % 1000]!.id)
      flush()
    },
    times: 30,
  },
  'swap two': {
    run: () => update((all) => all.map((row, i) => (i === 1 ? all[998]! : i === 998 ? all[1]! : row))),
    times: 30,
  },
  'insert middle': {
    run: () => update(all => all.toSpliced(500, 0, ...create(1))),
    undo: () => update(all => all.toSpliced(500, 1)),
    times: 30,
  },
  'remove middle': {
    run: () => update(all => all.toSpliced(500, 1)),
    undo: () => update(all => all.toSpliced(500, 0, ...create(1))),
    times: 30,
  },
  'remove one': {
    run: () => update((all) => all.toSpliced(4, 1)),
    undo: () => update((all) => [...all, ...create(1)]),
    times: 30,
  },
  ...(variant === 'states' && {
    'show and hide 1,000': {
      run: () => {
        isEditing.set(!isEditing.get())
        flush()
      },
      times: 9,
    },
  }),
  'clear 1,000': { run: () => update(() => []), undo: () => update(() => create(1000)), times: 9 },
}

/** The usual time of one operation, for each step. A median, so that garbage collection does not count. */
function measure(): Record<string, number> {
  const results: Record<string, number> = {}
  for (const [name, { run, undo, times }] of Object.entries(steps)) {
    if (variant === 'states' && (name === 'select' || name === 'update every 10th')) continue
    update(() => create(1000))
    if (name.startsWith('create')) update(() => [])
    const durations: number[] = []
    for (let i = 0; i < times; i++) {
      const start = performance.now()
      run()
      durations.push(performance.now() - start)
      undo?.()
    }
    if (name === 'select' && document.querySelector('tr.selected td')?.textContent !== String(selected.get())) {
      throw new Error('Incorrect row selection')
    }
    results[name] = durations.sort((a, b) => a - b)[Math.floor(times / 2)]!
  }
  update(() => [])
  return results
}

if (!measureMount) {
  for (let i = 0; i < 3; i++) measure()
}

function mountCycle(): void {
  const target = document.createElement('div')
  document.body.appendChild(target)
  try {
    rows.set(create(1000))
    const unmount = mount(Table, target)
    flush()
    if (target.querySelectorAll('tbody tr').length !== 1000) throw new Error('Rows missing after mount')
    unmount()
    // A disposed table must stay empty even when its source changes again.
    update(() => create(1))
    update(() => [])
    if (target.hasChildNodes()) throw new Error('Table content or anchors remain after unmount')
  } finally {
    target.remove()
  }
}
function cycle(): void {
  update(() => create(1000))
  if (document.querySelectorAll('tbody tr').length !== 1000) throw new Error('Rows missing after create')
  update(() => [])
  if (document.querySelector('tbody tr')) throw new Error('Rows remain after clear')
}

/** Keep fixture generation, source transforms and DOM assertions outside the timed interval. */
function measureEdits(): Record<string, number> {
  const initial = create(1000)
  const edits: Record<string, Row[]> = {
    'sort by id descending': initial.toSorted((a, b) => b.id - a.id),
    'filter alternate rows': initial.filter((_, i) => i % 2 === 0),
    'insert 100 in middle': initial.toSpliced(500, 0, ...create(100)),
    'delete 100 in middle': initial.toSpliced(500, 100),
    'rotate by 100': [...initial.slice(100), ...initial.slice(0, 100)],
  }
  const results: Record<string, number> = {}
  const nodes = () => Array.from(document.querySelectorAll('tbody tr'))
  for (const [name, next] of Object.entries(edits)) {
    const times: number[] = []
    for (let pass = 0; pass < 6; pass++) {
      update(() => initial)
      const before = nodes()
      const original = new Map(initial.map((row, i) => [row.id, before[i]]))
      const start = performance.now()
      update(() => next)
      const elapsed = performance.now() - start
      if (pass) times.push(elapsed)
      const after = nodes()
      if (before.length !== initial.length || after.length !== next.length) throw Error(name + ' row count')
      next.forEach(({ id }, index) => {
        const node = after[index]!
        if (node.firstElementChild?.textContent !== String(id)) throw Error(name + ' row order')
        if (original.has(id) && original.get(id) !== node) throw Error(name + ' replaced a retained row')
      })
    }
    results[name] = times.sort((a, b) => a - b)[2]!
  }
  update(() => [])
  return results
}

Object.assign(window, {
  measure: () => ({ ...measure(), ...measureEdits() }),
  cycle: measureMount ? mountCycle : cycle,
})
