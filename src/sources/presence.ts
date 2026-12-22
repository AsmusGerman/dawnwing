const SHOWN = [true] as const
const HIDDEN = [] as const

/** Items for a view that is either there or not. */
export function shownIf(isShown: boolean): readonly true[] {
  return isShown ? SHOWN : HIDDEN
}
