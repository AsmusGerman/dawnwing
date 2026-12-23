import { expect, test } from 'vitest'
import { component, css, type Renderable } from '../../src'
import { render } from '../helpers'
import card from './scoped/Card.css?scoped'

const colorOf = (element: Element) => getComputedStyle(element).color
const RED = 'rgb(255, 0, 0)'

const inline = css`
  i {
    color: rgb(0, 0, 255);
  }
`
const Card = component<{ children?: Renderable }>(({ children }) => (
  <section class={card}>
    <p>card</p>
    {children}
  </section>
))
const Inline = component<{ children?: Renderable }>(({ children }) => <div class={inline}>{children}</div>)

test('styles from a file reach their component, and not the page', () => {
  const { find } = render(() => (
    <main>
      <p id="page">page</p>
      <Card>
        <b>from the file that it imports</b>
      </Card>
    </main>
  ))
  expect(card).toMatch(/^dawnwing-\w+$/)
  expect(colorOf(find('section p'))).toBe(RED)
  expect(getComputedStyle(find('section p')).marginTop).toBe('3px')
  expect(getComputedStyle(find('section')).paddingTop).toBe('7px')
  expect(colorOf(find('b'))).toBe('rgb(0, 128, 0)')
  expect(colorOf(find('#page'))).not.toBe(RED)
})

test('styles from a file and from css stop at each other', () => {
  const { find } = render(() => (
    <Card>
      <Inline>
        <p id="in-css">x</p>
        <i>x</i>
        <Card>
          <i id="in-card">x</i>
        </Card>
      </Inline>
    </Card>
  ))
  expect(colorOf(find('#in-css'))).not.toBe(RED)
  expect(colorOf(find('i'))).toBe('rgb(0, 0, 255)')
  expect(colorOf(find('#in-card'))).not.toBe('rgb(0, 0, 255)')
})

test('a thousand components share one style sheet', () => {
  const styles = css`
    p {
      color: ${RED};
    }
  `
  const count = () => document.adoptedStyleSheets.length + document.styleSheets.length
  const before = count()
  const { host } = render(() => Array.from({ length: 1000 }, () => <Card><Inline><div class={styles} /></Inline></Card>))
  expect(host.querySelectorAll('section')).toHaveLength(1000)
  expect(count()).toBe(before)
})
