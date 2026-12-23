/** The elements that a person fills in. */
export type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

/**
 * What the element says now, in the type that the field has: a number stays a number.
 * An empty number is NaN, as in the browser's own `valueAsNumber`.
 */
export function readControl(control: Control, current: unknown): unknown {
  if (control instanceof HTMLSelectElement && control.multiple) {
    return [...control.selectedOptions].map((option) => option.value)
  }
  if (control instanceof HTMLInputElement) {
    const { type, checked, value, files } = control
    if (type === 'checkbox') {
      if (!Array.isArray(current)) return checked
      const others = current.filter((item) => item !== value)
      return checked ? [...others, value] : others
    }
    // Only the chosen one of a group speaks.
    if (type === 'radio' && !checked) return current
    if (type === 'file') return control.multiple ? [...files!] : files![0]
  }
  if (typeof current === 'number') return control.value === '' ? NaN : Number(control.value)
  return control.value
}

/** Makes the element say `value`. Leaves it alone if it already does, not to disturb who is typing. */
export function writeControl(control: Control, value: unknown): void {
  if (control instanceof HTMLSelectElement && control.multiple) {
    for (const option of control.options) option.selected = (value as string[]).includes(option.value)
    return
  }
  if (control instanceof HTMLInputElement) {
    if (control.type === 'checkbox') {
      control.checked = Array.isArray(value) ? value.includes(control.value) : Boolean(value)
      return
    }
    if (control.type === 'radio') {
      control.checked = control.value === String(value)
      return
    }
    if (control.type === 'file') {
      // A page may only empty it.
      if (value === undefined || (value as unknown[]).length === 0) control.value = ''
      return
    }
  }
  if (Object.is(readControl(control, value), value)) return
  control.value = value == null || Number.isNaN(value) ? '' : String(value)
}
