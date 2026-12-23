import type { Check } from '../check.ts'
import { changedInPlace } from './changed-in-place.ts'
import { computedByEffect } from './computed-by-effect.ts'
import { forgottenState } from './forgotten-state.ts'
import { frozenChoice, frozenValue } from './frozen.ts'
import { indexAsKey } from './index-as-key.ts'
import { lostScope } from './lost-scope.ts'
import { neverCleaned } from './never-cleaned.ts'
import { repeatedStyles } from './repeated-styles.ts'

export const checks: Check[] = [
  forgottenState,
  changedInPlace,
  frozenChoice,
  frozenValue,
  lostScope,
  neverCleaned,
  computedByEffect,
  indexAsKey,
  repeatedStyles,
]
