import { onTestFinished } from 'vitest'

/** Collects errors that zyo reports to the page, and stops them from failing the test run. */
export function captureReportedErrors(): string[] {
  const messages: string[] = []
  const onError = (event: ErrorEvent) => {
    messages.push(event.error instanceof Error ? event.error.message : event.message)
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  window.addEventListener('error', onError, { capture: true })
  onTestFinished(() => window.removeEventListener('error', onError, { capture: true }))
  return messages
}
