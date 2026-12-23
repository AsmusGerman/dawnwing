import { component, effect, when } from 'dawnwing'
import { router } from 'dawnwing/router'
import { ExamplePage } from './examples/ExamplePage'
import { findExample } from './examples/examples.model'
import { Home } from './home/Home'
import { NotFound } from './NotFound'
import { routes } from './routes'

export const App = component(() => {
  const pages = router(routes)
  return (
    <>
      <pages.home>
        <Home />
      </pages.home>
      <pages.example>{(params) => <Example name={params.get().name} />}</pages.example>
      <pages.notFound>
        <NotFound />
      </pages.notFound>
    </>
  )
})

const Example = component<{ name: string }>(({ name }) => {
  const found = when(() => findExample(name.get()))
  effect(() => {
    document.title = `${findExample(name.get())?.title ?? 'Not found'}, made with Dawnwing`
  })
  return (
    <>
      <found.yes>{(example) => <ExamplePage example={example.get()} />}</found.yes>
      <found.no>
        <NotFound />
      </found.no>
    </>
  )
})
