import { component, each, inject } from 'dawnwing'
import { BooksContext } from './books.store'
import styles from './BookList.css?scoped'

export const BookList = component(() => {
  const books = inject(BooksContext)
  const list = each(
    () => books.found.get(),
    (book) => book.id,
  )

  return (
    <section class={styles}>
      <books.all.loading>
        <p>Loading…</p>
      </books.all.loading>

      <books.all.error>
        {(error) => (
          <p role="alert">
            {error.get().message}. <button onClick={books.all.refetch}>Try again</button>
          </p>
        )}
      </books.all.error>

      <books.all.data>
        <p>{books.unread.get() === 0 ? 'You have read them all.' : `${books.unread.get()} still to read`}</p>
        <input
          type="search"
          aria-label="Search by title or author"
          placeholder="Title or author"
          value={books.search.get()}
          onInput={(event) => books.search.set(event.currentTarget.value)}
        />
        <ul>
          <list.items>
            {(book) => (
              <li>
                <label>
                  <input
                    type="checkbox"
                    checked={books.isRead(book.get().id)}
                    onChange={() => books.toggle(book.get().id)}
                  />
                  <span>
                    <strong>{book.get().title}</strong>
                    <small>
                      {book.get().author}, {book.get().year}
                    </small>
                  </span>
                </label>
              </li>
            )}
          </list.items>
        </ul>
        <list.empty>
          <p>No book has “{books.search.get()}” in it.</p>
        </list.empty>
      </books.all.data>
    </section>
  )
})
