import { component, css, provide } from 'dawnwing'
import { BookList } from './books/BookList'
import { BooksContext, createBooks } from './books/books.store'

const styles = css`
  :scope {
    max-width: 36rem;
    margin: 0 auto;
    padding: 3rem 1rem;
  }
  h1 {
    margin: 0;
    font-size: 2rem;
    line-height: 1.2;
  }
`

export const App = component(() => {
  // Everything inside can use this with inject(BooksContext).
  provide(BooksContext, createBooks())

  return (
    <main class={styles}>
      <h1>Reading list</h1>
      <BookList />
    </main>
  )
})
