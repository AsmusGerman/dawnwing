import { expect, test } from 'vitest'
import { findBooks, type Book } from './books.model'

const momo: Book = { id: 1, title: 'Momo', author: 'Michael Ende', year: 1973 }
const kindred: Book = { id: 2, title: 'Kindred', author: 'Octavia E. Butler', year: 1979 }

test('finds a book by its title and its author, in any order', () => {
  expect(findBooks([momo, kindred], 'ende momo')).toEqual([momo])
  expect(findBooks([momo, kindred], 'nobody')).toEqual([])
})

test('finds all of them without words', () => {
  expect(findBooks([momo, kindred], ' ')).toEqual([momo, kindred])
})
