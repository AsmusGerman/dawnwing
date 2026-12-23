import { component, css, signal, type Renderable } from 'dawnwing'

// With css, the styles are in the same file as the code, so a page only has to load one.
const styles = css`
  :scope {
    display: inline-flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.5rem 0.75rem;
    border: 1px solid #c9d0dc;
    border-radius: 10px;
  }
  output {
    min-width: 2ch;
    text-align: center;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  button {
    width: 2.25rem;
    height: 2.25rem;
    border: 0;
    border-radius: 8px;
    background: #4338ca;
    color: white;
    font: inherit;
    font-size: 1.25rem;
    line-height: 1;
    cursor: pointer;
  }
  button:disabled {
    background: #c9d0dc;
    color: #5b6478;
    cursor: default;
  }
`

interface QuantityPickerProps {
  /** Where it starts. */
  value: number
  max?: number
  /** The page hears this as the event "quantity-change", with the number as its detail. */
  onQuantityChange: (value: number) => void
  /** What is inside of the tag in the page. */
  children?: Renderable
}

export const QuantityPicker = component<QuantityPickerProps>(({ value, max, onQuantityChange, children }) => {
  const quantity = signal(value.get())
  const highest = () => max.get() ?? Infinity

  function change(by: number): void {
    quantity.set(quantity.get() + by)
    onQuantityChange(quantity.get())
  }

  return (
    <span class={styles}>
      {children}
      <button type="button" aria-label="One less" disabled={quantity.get() <= 0} onClick={() => change(-1)}>
        -
      </button>
      <output>{quantity.get()}</output>
      <button type="button" aria-label="One more" disabled={quantity.get() >= highest()} onClick={() => change(1)}>
        +
      </button>
    </span>
  )
})
