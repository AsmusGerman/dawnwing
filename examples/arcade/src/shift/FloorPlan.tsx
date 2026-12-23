import { component, computed, css, inject, onCleanup } from 'dawnwing'
import { ShiftContext } from './shift.store'

const styles = css`
  :scope {
    height: 4.5rem;
    max-width: 8rem;
  }
  @media (max-width: 40rem) {
    :scope {
      display: none;
    }
  }
`

/** What you have seen of the floor so far, drawn as one path. It only changes when you see more. */
export const FloorPlan = component(() => {
  const { visit, seen } = inject(ShiftContext)
  const level = () => visit.get().world.level
  const draw = (isWanted: (x: number, y: number) => boolean) => {
    const { world } = visit.get()
    // The set is not a signal, but its size is.
    seen.get()
    return [...world.seen]
      .map((square) => [square % world.level.width, Math.floor(square / world.level.width)] as const)
      .filter(([x, y]) => isWanted(x, y))
      .map(([x, y]) => `M${x} ${y}h1v1h-1z`)
      .join('')
  }
  const walls = computed(() => draw((x, y) => Boolean(level().wallAt(x, y)) && level().wallAt(x, y) !== 'X'))
  const rooms = computed(() => draw((x, y) => !level().wallAt(x, y)))
  const doors = computed(() => draw((x, y) => level().doors.some((door) => door.x === x && door.y === y)))
  const lift = computed(() => draw((x, y) => level().wallAt(x, y) === 'X'))

  let you!: SVGElement
  let frame = requestAnimationFrame(function follow() {
    const { x, y, angle } = visit.get().world.player
    you.setAttribute('transform', `translate(${x} ${y}) rotate(${(angle * 180) / Math.PI})`)
    frame = requestAnimationFrame(follow)
  })
  onCleanup(() => cancelAnimationFrame(frame))

  return (
    <svg class={styles} viewBox={`0 0 ${level().width} ${level().height}`} role="img" aria-label="Plan of the floor">
      <path d={rooms.get()} fill="#54457a" />
      <path d={walls.get()} fill="#a996d6" />
      <path d={doors.get()} fill="#ffd166" />
      <path d={lift.get()} fill="#63f0a0" />
      <path ref={(element) => (you = element)} d="M-.7-.7L1 0-.7.7z" fill="#ffffff" />
    </svg>
  )
})
