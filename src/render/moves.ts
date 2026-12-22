/**
 * Finds the largest set of rows that can stay where they are while the others move around them.
 *
 * `oldIndexes[i]` is the previous position of the row now at `i`, or -1 for a new row. Rows can
 * stay if their old positions still increase, so this is the longest increasing subsequence.
 * Returns positions in the new list, in increasing order.
 */
export function rowsThatStay(oldIndexes: Int32Array): number[] {
  // tails[n]: the position that ends the best run of length n + 1 found so far.
  const tails: number[] = []
  const previous = new Int32Array(oldIndexes.length)

  for (let i = 0; i < oldIndexes.length; i++) {
    const oldIndex = oldIndexes[i]!
    if (oldIndex === -1) continue

    let low = 0
    let high = tails.length
    // Usually rows are still in order, so try the end before searching.
    if (high > 0 && oldIndexes[tails[high - 1]!]! < oldIndex) low = high
    while (low < high) {
      const middle = (low + high) >> 1
      if (oldIndexes[tails[middle]!]! < oldIndex) low = middle + 1
      else high = middle
    }

    previous[i] = low > 0 ? tails[low - 1]! : -1
    tails[low] = i
  }

  const result = new Array<number>(tails.length)
  let position = tails.length > 0 ? tails[tails.length - 1]! : -1
  for (let i = result.length - 1; i >= 0; i--) {
    result[i] = position
    position = previous[position]!
  }
  return result
}
