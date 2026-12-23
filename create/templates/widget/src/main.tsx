import { defineElement } from 'dawnwing'
import { QuantityPicker } from './QuantityPicker'

// From here on, a page can use <quantity-picker value="2" max="10">.
defineElement('quantity-picker', QuantityPicker, {
  props: { value: { from: Number, default: 1 }, max: Number },
})
