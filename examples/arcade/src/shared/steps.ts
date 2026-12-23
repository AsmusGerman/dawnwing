/**
 * Turns the uneven time between two pictures into equal steps, so that a game has the same rules on
 * a slow and on a fast screen. Returns how far we are into the next step, from 0 to 1.
 */
export function createSteps(step: () => void, seconds = 1 / 120): (elapsed: number) => number {
  let left = 0
  return (elapsed) => {
    // After a pause, such as another tab, go on where we were instead of catching up.
    left += Math.min(elapsed, 0.1)
    for (; left >= seconds; left -= seconds) step()
    return left / seconds
  }
}
