import type { Book } from './books.model'

/** `signal` stops the request when nobody needs the answer any more. */
export async function fetchBooks(url: string, { signal }: { signal: AbortSignal }): Promise<Book[]> {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`The server answered ${response.status}`)
  return response.json()
}
