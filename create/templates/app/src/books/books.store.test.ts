import { createScope } from 'dawnwing'
import { afterEach, expect, test, vi } from 'vitest'
import { createBooks, type Books } from './books.store'

afterEach(() => vi.unstubAllGlobals())

test('counts what is left to read', async () => {
  const momo = { id: 1, title: 'Momo', author: 'Michael Ende', year: 1973 }
  vi.stubGlobal('fetch', async () => Response.json([momo]))

  // A store can own requests and effects. The scope is what ends them, as a component would.
  let books!: Books
  const end = createScope(() => (books = createBooks()))
  await vi.waitFor(() => expect(books.unread.get()).toBe(1))

  books.toggle(momo.id)
  expect(books.unread.get()).toBe(0)
  books.toggle(momo.id)
  expect(books.unread.get()).toBe(1)
  end()
})
