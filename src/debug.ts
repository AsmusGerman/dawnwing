import { directDependencies } from './signals/dependencies'
import { Effect } from './lifetime/effect'
import { requireScope } from './lifetime/scope'
import { Computed, untracked } from './signals/signals'

export type TraceEvent =
  | { type: 'invalidate' | 'dispose' }
  | { type: 'run'; dependencies: readonly object[] }

/** An opt-in effect that reports graph events without tracking reads made by the reporter. */
export function traceEffect(fn: () => void, report: (event: TraceEvent) => void): void {
  new TracedEffect(fn, report).start()
}

class TracedEffect extends Effect {
  constructor(private readonly runEffect: () => void, private readonly report: (event: TraceEvent) => void) {
    super(requireScope('traceEffect()'))
    // Decorate only this reaction. A dirty check may skip the execution entirely.
    const reaction = this.reaction
    const update = reaction.update.bind(reaction)
    reaction.update = () => {
      if (!this.isDisposed) this.emit({ type: 'invalidate' })
      update()
    }
    const start = reaction.start.bind(reaction)
    reaction.start = () => {
      start()
      if (this.isDisposed) return
      this.emit({ type: 'run', dependencies: directDependencies(reaction) })
    }
  }

  protected execute(): void {
    this.runEffect()
  }

  protected override endLifetime(): void {
    super.endLifetime()
    this.emit({ type: 'dispose' })
  }

  private emit(event: TraceEvent): void {
    try {
      untracked(() => this.report(event))
    } catch (error) {
      reportError(error)
    }
  }
}

/** Capture during the run event, before another update can change the graph. */
export function dependencyDiagram(
  event: Extract<TraceEvent, { type: 'run' }>,
  names?: ReadonlyMap<object, string>,
): string {
  const graph = snapshot(event, names)
  const lines = ['flowchart LR', '  effect["Effect"]']
  for (const [id, node] of graph) if (id !== 'effect') lines.push(`  ${id}["${node.label}"]`)
  for (const [target, node] of graph) {
    for (const source of node.inputs) lines.push(`  ${source} --> ${target}`)
  }
  return lines.join('\n')
}

interface NodeInfo {
  label: string
  inputs: Set<string>
}

function snapshot(event: Extract<TraceEvent, { type: 'run' }>, names?: ReadonlyMap<object, string>) {
  const graph = new Map<string, NodeInfo>([['effect', { label: 'Effect', inputs: new Set() }]])
  const ids = new Map<object, string>()
  const pending: object[] = []
  function connect(source: object, target: string): void {
    let id = ids.get(source)
    if (!id) {
      id = 'n' + ids.size
      ids.set(source, id)
      pending.push(source)
      const name = names?.get(source)?.replace(/[^a-zA-Z0-9 _.-]/g, '_').slice(0, 80)
      const kind = source instanceof Computed ? 'Computed' : 'Source'
      graph.set(id, { label: name || kind + ' ' + ids.size, inputs: new Set() })
    }
    graph.get(target)!.inputs.add(id)
  }
  for (const source of event.dependencies) connect(source, 'effect')
  // Only inspect local computed links. Never evaluate getters or cross a relay.
  for (const node of pending) {
    if (!(node instanceof Computed)) continue
    for (const source of directDependencies(node)) connect(source, ids.get(node)!)
  }
  return graph
}

/** A local debugger for one traced effect. Snapshots contain labels and links only. */
export function createTraceExplorer(host: HTMLElement, names?: ReadonlyMap<object, string>) {
  const panel = document.createElement('section')
  panel.setAttribute('aria-label', 'Effect explorer')
  const root = panel.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  style.textContent = `
    :host { display:block; font:14px/1.5 system-ui; color:#183447; background:#f6fafb;
      border:1px solid #bdd0d6; border-radius:10px; padding:16px }
    header,nav { display:flex; flex-wrap:wrap; gap:8px; align-items:center }
    strong { margin-right:auto }
    button,select { color:inherit; font:inherit; border:1px solid #a9c1cb; border-radius:6px;
      background:white; padding:5px 9px; max-width:100%; cursor:pointer; overflow-wrap:anywhere }
    button:hover { background:#e4f3f4 }
    button:disabled { opacity:.55; cursor:default }
    h3 { font-size:15px; margin:14px 0 6px; overflow-wrap:anywhere }
    nav { padding-top:8px }
    nav button { color:#075e61; border-color:#84bcbc }
  `
  const bar = document.createElement('header')
  const title = document.createElement('strong')
  title.textContent = 'Effect history'
  const list = document.createElement('select')
  list.setAttribute('aria-label', 'Trace event')
  const heading = document.createElement('h3')
  heading.textContent = 'Waiting for first execution'
  const links = document.createElement('nav')
  links.setAttribute('aria-label', 'Dependencies')
  const history: { number: number; type: string; graph?: Map<string, NodeInfo> }[] = []
  let active = true
  let sequence = 0
  let follow = true

  function button(label: string, action: () => void) {
    const control = document.createElement('button')
    control.type = 'button'
    control.textContent = label
    control.onclick = action
    return control
  }

  function show(id = 'effect') {
    const event = history[list.selectedIndex]
    const graph = event?.graph
    links.replaceChildren()
    if (!graph) {
      heading.textContent = event ? (event.type === 'dispose' ? 'Effect disposed' : 'Invalidated · execution pending or skipped') : 'Waiting for first execution'
      return
    }
    const node = graph.get(id)!
    heading.textContent = node.label + ' · ' + node.inputs.size + ' direct inputs'
    for (const source of node.inputs) {
      links.append(button('← ' + graph.get(source)!.label, () => show(source)))
    }
    for (const [reader, info] of graph) {
      if (info.inputs.has(id)) links.append(button(info.label + ' →', () => show(reader)))
    }
  }

  const latest = button('Follow latest', () => {
    follow = true
    latest.disabled = true
    list.selectedIndex = history.length - 1
    show()
  })
  latest.disabled = true
  list.onchange = () => {
    latest.disabled = follow = false
    show()
  }
  function clear() {
    history.length = 0
    list.replaceChildren()
    latest.disabled = follow = true
    show()
  }
  bar.append(title, list, latest, button('Clear', clear))
  root.append(style, bar, heading, links)
  host.append(panel)

  return {
    report(event: TraceEvent) {
      if (!active) return
      const selected = list.selectedIndex
      const entry = { number: ++sequence, type: event.type, graph: event.type === 'run' ? snapshot(event, names) : undefined }
      history.push(entry)
      list.add(new Option('#' + entry.number + ' · ' + entry.type))
      const evict = history.length > 100
      if (evict) {
        history.shift()
        list.remove(0)
      }
      list.selectedIndex = follow ? history.length - 1 : Math.max(0, selected - Number(evict))
      if (follow || (evict && selected === 0)) show()
    },
    dispose() {
      active = false
      clear()
      panel.remove()
    },
  }
}
