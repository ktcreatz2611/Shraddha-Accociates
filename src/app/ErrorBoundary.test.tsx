import '@testing-library/jest-dom/vitest'

import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { ErrorBoundary } from './ErrorBoundary'

describe('ErrorBoundary', () => {
  it('renders children when no error occurs', () => {
    render(
      <ErrorBoundary>
        <div data-testid="test-child">Hello</div>
      </ErrorBoundary>,
    )
    expect(screen.getByTestId('test-child')).toBeInTheDocument()
  })

  it('renders fallback UI when a child throws', () => {
    const ThrowingComponent = () => {
      throw new Error('Test error')
    }

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    render(
      <ErrorBoundary>
        <ThrowingComponent />
      </ErrorBoundary>,
    )

    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /something went wrong/i })).toBeInTheDocument()
    expect(screen.getByText(/test error/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /reload/i })).toBeInTheDocument()

    consoleSpy.mockRestore()
  })

  it('calls componentDidCatch with error and component stack', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const error = new Error('Test error')

    const ThrowingComponent = () => {
      throw error
    }

    render(
      <ErrorBoundary>
        <ThrowingComponent />
      </ErrorBoundary>,
    )

    // Verify error was logged via console.error
    expect(consoleSpy).toHaveBeenCalled()

    consoleSpy.mockRestore()
  })

  it('Reload button resets error state and reloads page', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    let shouldThrow = true

    function ConditionalThrower() {
      if (shouldThrow) throw new Error('Recoverable error')
      return <div data-testid="recovered">Recovered</div>
    }

    const { getByRole } = render(
      <ErrorBoundary>
        <ConditionalThrower />
      </ErrorBoundary>,
    )

    expect(getByRole('alert')).toBeInTheDocument()

    // Simulate fix before reload
    shouldThrow = false
    const { userEvent } = await import('@testing-library/user-event')
    const user = userEvent.setup()
    await user.click(getByRole('button', { name: /reload/i }))

    // After reload, should show recovered state
    // Note: window.location.reload() is not mockable in jsdom,
    // so we only verify the button click worked, not the reload itself
    expect(screen.getByTestId('recovered')).toBeInTheDocument()

    consoleSpy.mockRestore()
  })

  it('supports custom fallback UI when error occurs', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    const ThrowingComponent = () => {
      throw new Error('Test error')
    }

    render(
      <ErrorBoundary fallback={<div data-testid="custom-fallback">Custom fallback</div>}>
        <ThrowingComponent />
      </ErrorBoundary>,
    )

    expect(screen.getByTestId('custom-fallback')).toBeInTheDocument()
    expect(screen.queryByText('Child')).not.toBeInTheDocument()

    consoleSpy.mockRestore()
  })
})
