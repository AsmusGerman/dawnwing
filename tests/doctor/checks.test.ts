import { describe, expect, test } from 'vitest'
import { examine } from '../../src/doctor/examine'

const IMPORTS = `import { boundary, component, computed, css, each, effect, inject, onCleanup, onMount, provide, resource, signal, untracked, view, when } from 'dawnwing'
import { defineRoutes, router } from 'dawnwing/router'
import { form } from 'dawnwing/form'
`

const find = (code: string, files: Record<string, string> = {}) =>
  examine('src/App.tsx', IMPORTS + code, { read: (path) => files[path] })
const names = (code: string, files?: Record<string, string>) => find(code, files).map(({ check }) => check)

/** Code inside of a component that shows `tags`. */
const inComponent = (setup: string, tags = '<p />') => `const App = component(({ user, id }) => {\n${setup}\nreturn ${tags}\n})`

interface Cases {
  /** Each of these has exactly this one problem. */
  sick: Record<string, string>
  /** Each of these is fine. A false alarm is worse than a miss. */
  healthy: Record<string, string>
}

const cases: Record<string, Cases> = {
  'forgotten-state': {
    sick: {
      'an error that is not shown': inComponent('const orders = resource(() => 1, load)', '<orders.data>{(o) => o.get()}</orders.data>'),
      'only the latest value is used': inComponent('const orders = resource(() => 1, load)\nconst n = computed(() => orders.latest())', '<p>{n.get()}</p>'),
      'taken apart without the error': inComponent('const { data, loading } = resource(() => 1, load)', '<data />'),
      'a boundary that hides what failed': inComponent('const part = boundary()', '<part.content>x</part.content>'),
      'a form that hides that it failed': inComponent("const contact = form({ email: '' }, send)", '<form ref={contact.bind}><contact.sent>x</contact.sent></form>'),
      'a case without its view': inComponent("const tab = when(() => t.get(), ['info', 'reviews'])", '<tab.info>x</tab.info>'),
      'a name in a map': inComponent("const tab = when(() => t.get(), { Busy: 'in-progress', Done: 'done' })", '<tab.Done />'),
      'a list with a name of its own': `const tabs = ['a', 'b'] as const\n${inComponent('const tab = when(() => t.get(), tabs)', '<tab.a />')}`,
      'a member of an enum': `enum Phase { Idle, Saving }\n${inComponent('const screen = when(() => p.get(), Phase)', '<screen.Idle />')}`,
      'a member of an exported enum, taken apart': `export enum Phase { Idle = 'idle', Saving = 'saving' }\n${inComponent('const { Idle } = when(() => p.get(), Phase)', '<Idle />')}`,
      'a named kind of data': inComponent("const screen = when(() => s.get(), 'type', ['success', 'error'])", '<p><screen.success /><screen.otherwise /></p>'),
      'a page without its view': `const routes = defineRoutes({ home: '/', about: '/about' })\n${inComponent('const pages = router(routes)', '<pages.home>x</pages.home>')}`,
    },
    healthy: {
      'an error that is shown': inComponent('const orders = resource(() => 1, load)', '<p><orders.data /><orders.error>{(e) => e.get().message}</orders.error></p>'),
      'a boundary that tells': inComponent('const part = boundary()', '<p><part.content>x</part.content><part.failed>sorry</part.failed></p>'),
      'a form that tells': inComponent("const contact = form({ email: '' }, send)", '<form ref={contact.bind}><contact.failed>x</contact.failed></form>'),
      'an error handled in code': inComponent('const orders = resource(() => 1, load)\nconst Failed = orders.error', '<Failed>x</Failed>'),
      'given to someone else': inComponent('const orders = resource(() => 1, load)\nprovide(Orders, orders)'),
      'given to a component': inComponent('const orders = resource(() => 1, load)', '<List orders={orders} />'),
      'returned': 'const loadOrders = () => resource(() => 1, load)\nfunction other() { const orders = resource(() => 1, load); return orders }',
      'exported': 'export const orders = resource(() => 1, load)\norders.latest()',
      'all cases shown': inComponent("const tab = when(() => t.get(), ['a', 'b'])", '<p><tab.a /><tab.b /></p>'),
      'a condition without its other side': inComponent('const session = when(() => user.get())', '<session.yes>x</session.yes>'),
      'an enum with all members shown': `enum Phase { Idle, 'Saving' }\n${inComponent('const screen = when(() => p.get(), Phase)', '<p><screen.Idle /><screen.Saving /></p>')}`,
      'kinds of data, which are in the types': inComponent("const screen = when(() => s.get(), 'type')", '<screen.success />'),
      'an enum from a package': `import { Phase } from 'somewhere'\n${inComponent('const screen = when(() => p.get(), Phase)', '<screen.Idle />')}`,
      'a map that is not all written here': inComponent("const tab = when(() => t.get(), { ...more, A: 'a' })", '<tab.B />'),
      'cases that can change': `let tabs = ['a']\ntabs = []\n${inComponent('const tab = when(() => t.get(), tabs)', '<tab.b />')}`,
      'cases that are not written here': inComponent('const tab = when(() => t.get(), [...tabs])', '<tab.a />'),
      'routes from a place we cannot see': `import { routes } from 'somewhere'\n${inComponent('const pages = router(routes)', '<pages.home />')}`,
      'taken apart with the rest': inComponent('const { data, ...rest } = resource(() => 1, load)', '<data />'),
    },
  },

  'changed-in-place': {
    sick: {
      push: 'const tasks = signal([])\ntasks.get().push(1)',
      'through a variable': 'const tasks = signal([])\nfunction add() { const list = tasks.get(); list.push(1); tasks.set(list) }',
      sort: 'const sorted = computed(() => tasks.get().sort())',
      'on a prop': inComponent('const add = () => user.get().push(1)'),
      'a property': 'const settings = signal({ dark: false })\nsettings.get().dark = true',
      'an item': 'const tasks = signal([1])\ntasks.get()[0] = 2',
      'a counter': 'const state = signal({ n: 0 })\nstate.get().n++',
      delete: 'const state = signal({ n: 0 })\ndelete state.get().n',
    },
    healthy: {
      'a new array': 'tasks.set([...tasks.get(), 1])',
      'a copy': 'const copy = [...tasks.get()]\ncopy.push(1)\nconst sorted = tasks.get().toSorted()\nconst s = tasks.get().slice().sort()',
      'a Map, whose get takes a key': 'const groups = new Map()\ngroups.get(key).push(1)',
      'a property of an element': 'const input = signal(null)\ninput.get().value = ""',
      'something we know nothing about': inComponent('const f = () => { user.get().name = "x" }'),
      'a new variable': 'let list = tasks.get()\nlist = []\nlist.push(1)',
      'an array that is not from a signal': 'const list = []\nlist.push(1)\nlist.sort()',
    },
  },

  'frozen-choice': {
    sick: {
      'an early return': inComponent('if (!user.get()) return <Login />'),
      'a block': inComponent('if (user.get().isAdmin) { log(); return <Admin /> }'),
      switch: inComponent('switch (user.get().role) { case "a": return <A />; default: return <B /> }'),
      'a returned condition': inComponent('', 'user.get() ? <A /> : <B />'),
      'an arrow function': 'const App = component(({ user }) => user.get() && <A />)',
      'between tags': inComponent('', '<list.items>{(task) => { if (task.get().done) return <Done />; return <Open /> }}</list.items>'),
    },
    healthy: {
      'inside a tag': inComponent('', '<>{user.get() ? <A /> : <B />}</>'),
      'between tags, where the compiler helps': inComponent('', '<list.items>{(task) => task.get().done ? <A /> : <B />}</list.items>'),
      'between tags with a return': inComponent('', '<list.items>{(task) => { return task.get().done && <A /> }}</list.items>'),
      'in a function that runs later': inComponent('const save = () => { if (!user.get()) return; send() }', '<button onClick={save} />'),
      'in a computed': inComponent('const name = computed(() => { if (!user.get()) return "x"; return user.get().name })', '<p>{name.get()}</p>'),
      'not about a signal': inComponent('if (window.legacy) return <Old />'),
      'nothing is returned': inComponent('if (user.get()) log("started")'),
      'on purpose': inComponent('if (untracked(() => user.get())) return <A />'),
      'a function that is not a component': 'function label(user) { if (user.get()) return "a"; return "b" }',
      'a tag with a condition inside': 'const App = component(({ user }) => <p>{user.get() ? 1 : 2}</p>)',
    },
  },

  'frozen-value': {
    sick: {
      'shown between tags': inComponent('const name = user.get().name', '<p>{name}</p>'),
      'calculated first': inComponent('const total = price.get() * count.get()', '<p>Total {total + 1}</p>'),
      'in an attribute': inComponent('const label = `Hi ${user.get()}`', '<p title={label} />'),
      'from a helper': inComponent('const label = format(price.get())', '<p>{label}</p>'),
      'a list': inComponent('const open = tasks.get().filter((t) => !t.done)', '<p>{open.length}</p>'),
      'between tags': inComponent('', '<list.items>{(task) => { const t = task.get(); return <li>{t.title}</li> }}</list.items>'),
    },
    healthy: {
      'a computed': inComponent('const name = computed(() => user.get().name)', '<p>{name.get()}</p>'),
      'to begin with': inComponent('const count = signal(id.get())', '<p>{count.get()}</p>'),
      'in a listener': inComponent('const first = id.get()', '<button onClick={() => log(first)} />'),
      'not shown': inComponent('const first = id.get()\nlog(first)'),
      'read inside a function': inComponent('const name = () => user.get().name', '<p>{name()}</p>'),
      'a store made from a value': inComponent('const cart = createCart(user.get())', '<p>{cart.count.get()}</p>'),
      'on purpose': inComponent('const first = untracked(() => id.get())', '<p>{first}</p>'),
      'in a function that runs later': inComponent('const save = () => { const n = id.get(); return <p>{n}</p> }'),
      'a listener made from a value': inComponent('const save = createSave(id.get())', '<button onClick={save} />'),
    },
  },

  'lost-scope': {
    sick: {
      'after an await': inComponent('onMount(async () => { await load(); onCleanup(stop) })'),
      'in a listener': inComponent('', '<button onClick={() => { effect(() => log()) }} />'),
      'in a named listener': inComponent('function save() { const cart = inject(Cart) }', '<button onClick={save} />'),
      'in a timer': inComponent('setTimeout(() => { onCleanup(stop) }, 10)'),
      'in a promise': inComponent('load().then(() => { provide(Data, 1) })'),
    },
    healthy: {
      directly: inComponent('onCleanup(stop)\neffect(() => { onCleanup(stop) })\nonMount(() => { onCleanup(stop) })'),
      'before an await': inComponent('onMount(async () => { onCleanup(stop); await load() })'),
      'in reusable logic': 'export function useThing() { onCleanup(stop) }',
      'signals can be made anywhere': inComponent('', '<button onClick={() => { const s = signal(0) }} />'),
      'someone else’s function': 'import { effect as other } from "elsewhere"\nsetTimeout(() => { other(() => {}) })',
      'an await in another function': inComponent('const f = async () => { await x }\nonCleanup(stop)'),
    },
  },

  'never-cleaned': {
    sick: {
      'a timer': inComponent('setInterval(tick, 1000)'),
      'a listener on the page': inComponent('window.addEventListener("resize", update)'),
      'without window': inComponent('onMount(() => { addEventListener("resize", update) })'),
      'a connection in an effect': inComponent('effect(() => { const s = new WebSocket(id.get()) })'),
      'only one of two is stopped': inComponent('const t = setInterval(a, 1)\nonCleanup(() => clearInterval(t))\ndocument.addEventListener("x", a)'),
    },
    healthy: {
      stopped: inComponent('const t = setInterval(tick, 1000)\nonCleanup(() => clearInterval(t))'),
      'a listener that is removed': inComponent('addEventListener("x", f)\nonCleanup(() => removeEventListener("x", f))'),
      once: inComponent('addEventListener("x", f, { once: true })'),
      'with a signal': inComponent('addEventListener("x", f, { signal: controller.signal })'),
      'on an element of the component': inComponent('const box = document.createElement("div")\nbox.addEventListener("x", f)'),
      'stopped by a helper': inComponent('const s = new WebSocket(u)\nonCleanup(closeAll)'),
      'for the whole app': 'setInterval(tick, 1000)',
      'a timer that ends by itself': inComponent('setTimeout(tick, 1000)'),
      'your own function': `function setInterval() {}\n${inComponent('setInterval()')}`,
    },
  },

  'computed-by-effect': {
    sick: {
      'fills another signal': inComponent('const full = signal("")\neffect(() => full.set(user.get().first + user.get().last))', '<p>{full.get()}</p>'),
      'with a body': inComponent('const n = signal(0)\neffect(() => { n.set(user.get().length) })', '<p>{n.get()}</p>'),
    },
    healthy: {
      'also set by a person': inComponent('const draft = signal("")\neffect(() => draft.set(user.get().name))', '<input value={draft.get()} onInput={(e) => draft.set(e.currentTarget.value)} />'),
      'does more': inComponent('const n = signal(0)\neffect(() => { n.set(user.get().length); save() })'),
      'does not depend on a signal': inComponent('const n = signal(0)\neffect(() => n.set(Date.now()))'),
      'given to someone else': inComponent('const n = signal(0)\neffect(() => n.set(user.get().length))\nshare(n)'),
      'not a signal made here': inComponent('effect(() => title.set(user.get().name))'),
    },
  },

  'repeated-styles': {
    sick: {
      'in a component': inComponent('const styles = css`p { color: red }`', '<p class={styles} />'),
      'with a value that changes': inComponent('const styles = css`p { width: ${Math.random()}px }`', '<p class={styles} />'),
      'in a function of the component': inComponent('const styles = () => css`p { color: red }`', '<p class={styles()} />'),
      'for each row': inComponent('const list = each(() => tasks.get())', '<list.items>{(task) => <p class={css`b { color: red }`} />}</list.items>'),
    },
    healthy: {
      'at the top of the file': `const styles = css\`p { color: red }\`\n${inComponent('', '<p class={styles} />')}`,
      'made by a function that the file calls': 'const buttonIn = (color) => css`button { color: ${color} }`\nconst red = buttonIn("red")',
      'another css': `import { css as other } from 'somewhere'\n${inComponent('const styles = other`p { color: red }`', '<p class={styles} />')}`,
    },
  },

  'index-as-key': {
    sick: {
      each: inComponent('const list = each(() => tasks.get(), (_, i) => i)', '<list.items />'),
      'block arrow': inComponent('const list = each(() => tasks.get(), (_, i) => { return i })', '<list.items />'),
      'function expression': inComponent('const List = view(() => tasks.get(), function (_, i) { return String(i) })', '<List />'),
      'as text': inComponent('const List = view(() => tasks.get(), (task, index) => String(index))', '<List />'),
    },
    healthy: {
      'block with item key': inComponent('const list = each(() => tasks.get(), (task, i) => { return task.id })', '<list.items />'),
      'its own id': inComponent('const list = each(() => tasks.get(), (task) => task.id)', '<list.items />'),
      'part of the key': inComponent('const list = each(() => tasks.get(), (task, i) => task.name + i)', '<list.items />'),
      'a list that never changes': inComponent('const list = each(() => ["a", "b"], (_, i) => i)', '<list.items />'),
    },
  },
}

for (const [check, { sick, healthy }] of Object.entries(cases)) {
  describe(check, () => {
    test.for(Object.entries(sick))('finds: %s', ([, code]) => expect(names(code)).toEqual([check]))
    test.for(Object.entries(healthy))('accepts: %s', ([, code]) => expect(names(code)).toEqual([]))
  })
}

test('follows routes into the file they come from', () => {
  const app = `import { routes } from './routes'\n${inComponent('const pages = router(routes)', '<pages.home />')}`
  const file = `import { defineRoutes } from 'dawnwing/router'\nimport { form } from 'dawnwing/form'\nexport const routes = defineRoutes({ home: '/', about: '/about' })`
  expect(find(app, { 'src/routes.ts': file }).map(({ message }) => message)).toEqual([
    'The page "about" has an address, but it is not shown anywhere.',
  ])
  expect(find(app)).toEqual([])
})

test('knows the library by its import, not by names', () => {
  expect(names('import { effect as run } from "dawnwing"\nsetTimeout(() => { run(() => {}) })')).toEqual(['lost-scope'])
  expect(examine('a.ts', 'const tasks = signal([])\ntasks.get().push(1)')).toEqual([])
})

test('the cases of a when can come from another file', () => {
  const files = {
    'src/phase.ts': `export enum Phase { Idle, Saving, Failed }\nexport const names = { Busy: 'in-progress', Done: 'done' } as const`,
  }
  const check = (importing: string, cases: string, tags: string) =>
    find(`import { ${importing} } from './phase'\n${inComponent(`const screen = when(() => p.get(), ${cases})`, tags)}`, files)

  const [problem, ...others] = check('Phase as Step', 'Step', '<p><screen.Idle /><screen.Saving /></p>')
  expect(others).toEqual([])
  expect(problem).toMatchObject({
    message: '"screen" has the case "Failed", but it is not shown anywhere.',
    path: 'src/App.tsx',
    line: 6,
  })
  expect(check('names', 'names', '<screen.Done />').map((it) => it.message)).toEqual([
    '"screen" has the case "Busy", but it is not shown anywhere.',
  ])
  expect(check('Phase', 'Phase', '<p><screen.Idle /><screen.Saving /><screen.Failed /></p>')).toEqual([])
  expect(check('Phase', '{ Idle: Phase.Idle }', '<screen.Idle />')).toEqual([])
})
