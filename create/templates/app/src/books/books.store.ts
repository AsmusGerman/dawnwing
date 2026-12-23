import { computed, createContext, resource, signal } from 'dawnwing'
import { fetchBooks } from './books.api'
import { findBooks } from './books.model'

export type Books = ReturnType<typeof createBooks>

export const BooksContext = createContext<Books>('books')

/** The books as they are now, and what people can do with them. */
export function createBooks() {
  const all = resource(() => `${import.meta.env.BASE_URL}books.json`, fetchBooks)
  const search = signal('')
  const read = signal<ReadonlySet<number>>(new Set())

  return {
    all,
    search,
    found: computed(() => findBooks(all.latest() ?? [], search.get())),
    unread: computed(() => (all.latest() ?? []).filter(({ id }) => !read.get().has(id)).length),
    isRead: (id: number) => read.get().has(id),
    toggle(id: number) {
      // A signal notices a new value, not a change inside of the old one.
      const next = new Set(read.get())
      if (!next.delete(id)) next.add(id)
      read.set(next)
    },
  }
}
