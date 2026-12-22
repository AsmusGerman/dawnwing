import { expect, test } from 'vitest'
import { component, css, type Renderable } from '../../src'
import { render } from '../helpers'

const colorOf = (element: Element) => getComputedStyle(element).color
const RED = 'rgb(255, 0, 0)'
const BLUE = 'rgb(0, 0, 255)'

const outer = css`
  :scope {
    padding-top: 7px;
  }
  p {
    color: ${RED};
  }
  @media (min-width: 1px) {
    p {
      margin-top: 3px;
    }
  }
`
const inner = css`
  :scope {
    padding-top: 1px;
  }
`

const Inner = component<{ children?: Renderable }>(({ children }) => (
  <div class={inner}>
    <p id="inner">inner</p>
    {children}
  </div>
))

test('styles reach their component, not the page and not the next component', () => {
  const { find } = render(() => (
    <main>
      <p id="page">page</p>
      <section class={outer}>
        <p id="own">own</p>
        <Inner>
          <section class={outer}>
            <p id="nested">nested</p>
          </section>
        </Inner>
      </section>
    </main>
  ))
  expect(colorOf(find('#own'))).toBe(RED)
  expect(getComputedStyle(find('#own')).marginTop).toBe('3px')
  expect(getComputedStyle(find('section')).paddingTop).toBe('7px')
  expect(colorOf(find('#page'))).not.toBe(RED)
  expect(colorOf(find('#inner'))).not.toBe(RED)
  expect(colorOf(find('#nested'))).toBe(RED)
})

test('they win over a rule of the page that is equally specific', () => {
  const page = document.createElement('style')
  page.textContent = `p { color: ${BLUE} }`
  const { find, host } = render(() => (
    <section class={outer}>
      <p>text</p>
    </section>
  ))
  host.prepend(page)
  expect(colorOf(find('p'))).toBe(RED)
})

test('the same text is added once, and works next to other classes', () => {
  const before = document.adoptedStyleSheets.length
  const create = () => css`b { color: ${BLUE} }`
  const first = create()
  expect(create()).toBe(first)
  expect(document.adoptedStyleSheets.length).toBe(before + 1)
  const { find } = render(() => (
    <p class={`big ${first}`}>
      <b>text</b>
    </p>
  ))
  expect(colorOf(find('b'))).toBe(BLUE)
})
