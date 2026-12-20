/**
 * Global error logging utility.
 *
 * Routes window 'error' and 'unhandledrejection' events to a central logger
 * for consistent formatting and debugging.
 */
export function formatError(error: unknown, context?: string): string {
  const timestamp = new Date().toISOString()
  const location = context ? ` [${context}]` : ''
  if (error instanceof Error) {
    return `[${timestamp}]${location} ${error.name}: ${error.message}\n${error.stack ?? ''}`
  }
  if (typeof error === 'object' && error !== null) {
    return `[${timestamp}]${location} ${JSON.stringify(error, null, 2)}`
  }
  return `[${timestamp}]${location} ${String(error)}`
}

export function logError(error: unknown, context?: string): void {
  console.error(formatError(error, context))
}

export function setupGlobalErrorHandlers(): void {
  window.addEventListener('error', (event) => {
    const location = event.filename
      ? `${event.filename}:${String(event.lineno || 0)}:${String(event.colno || 0)}`
      : 'unknown'
    logError(event.error, `window.error: ${location}`)
  })

  window.addEventListener('unhandledrejection', (event) => {
    logError(event.reason, 'unhandledrejection')
  })
}
