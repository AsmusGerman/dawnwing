export interface Book {
  id: number
  title: string
  author: string
  year: number
}

/** The books that have all the words in their title or author. */
export function findBooks(books: Book[], words: string): Book[] {
  const wanted = words.toLowerCase().split(/\s+/).filter(Boolean)
  return books.filter(({ title, author }) => {
    const text = `${title} ${author}`.toLowerCase()
    return wanted.every((word) => text.includes(word))
  })
}
