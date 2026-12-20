import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Children, isValidElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Hero3D } from '@/features/hero-3d/Hero3D'
import * as webglSupport from '@/features/hero-3d/webglSupport'

const orbitControlsSpy = vi.fn()

vi.mock('@react-three/fiber', () => ({
  Canvas: ({ children }: { children: ReactNode }) => {
    const controlsOnly = Children.toArray(children).filter(
      (child) =>
        isValidElement(child) &&
        typeof child.type === 'function' &&
        child.type.name === 'CameraController',
    )
    return <div data-testid="mock-r3f-canvas">{controlsOnly}</div>
  },
  useThree: () => ({
    camera: {
      position: {
        copy: vi.fn(),
        set: vi.fn(),
      },
    },
  }),
}))

vi.mock('@react-three/drei', () => ({
  OrbitControls: (props: { autoRotate?: boolean }) => {
    orbitControlsSpy(props)
    return <div data-testid="mock-orbit-controls" data-auto-rotate={String(props.autoRotate)} />
  },
}))

function mockMatchMedia(matchesReducedMotion: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)' ? matchesReducedMotion : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

describe('Hero3D', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    orbitControlsSpy.mockClear()
  })

  it('renders the static architectural fallback cleanly when WebGL is unavailable', () => {
    mockMatchMedia(false)
    vi.spyOn(webglSupport, 'isWebGLAvailable').mockReturnValue(false)

    render(<Hero3D />)

    const fallback = screen.getByTestId('hero-3d-fallback')
    expect(fallback).toBeInTheDocument()
    expect(fallback).toHaveAttribute('data-fallback-reason', 'unavailable')
    expect(screen.queryByTestId('mock-r3f-canvas')).not.toBeInTheDocument()
  })

  it('updates the active floor info panel when keyboard zone buttons are activated', async () => {
    const user = userEvent.setup()
    mockMatchMedia(false)
    vi.spyOn(webglSupport, 'isWebGLAvailable').mockReturnValue(false)

    render(<Hero3D />)

    const infoPanel = screen.getByTestId('zone-info-panel')
    expect(infoPanel).toHaveTextContent('Mid-Rise 2BHK & 3BHK Flats')

    const podiumButton = screen.getByTestId('zone-btn-podium')
    podiumButton.focus()
    await user.keyboard('{Enter}')

    expect(podiumButton).toHaveAttribute('aria-pressed', 'true')
    expect(infoPanel).toHaveTextContent('Commercial Retail Podium')
    expect(infoPanel).toHaveTextContent('Levels G – 2')

    const penthouseButton = screen.getByTestId('zone-btn-penthouse')
    penthouseButton.focus()
    await user.keyboard(' ')

    expect(penthouseButton).toHaveAttribute('aria-pressed', 'true')
    expect(infoPanel).toHaveTextContent('Upper Executive Suites & Penthouse')
    expect(infoPanel).toHaveTextContent('Floors 11 – 14')
  })

  it('disables 3D auto-rotation when prefers-reduced-motion is enabled', async () => {
    mockMatchMedia(true)
    vi.spyOn(webglSupport, 'isWebGLAvailable').mockReturnValue(true)

    render(<Hero3D />)

    expect(screen.getByTestId('hero-3d-stage')).toHaveAttribute('data-reduced-motion', 'true')

    await waitFor(() => {
      expect(screen.getByTestId('mock-orbit-controls')).toBeInTheDocument()
    })

    expect(screen.getByTestId('mock-orbit-controls')).toHaveAttribute('data-auto-rotate', 'false')
    expect(orbitControlsSpy).toHaveBeenCalledWith(expect.objectContaining({ autoRotate: false }))
  })

  it('enables 3D auto-rotation when prefers-reduced-motion is not enabled', async () => {
    mockMatchMedia(false)
    vi.spyOn(webglSupport, 'isWebGLAvailable').mockReturnValue(true)

    render(<Hero3D />)

    expect(screen.getByTestId('hero-3d-stage')).toHaveAttribute('data-reduced-motion', 'false')

    await waitFor(() => {
      expect(screen.getByTestId('mock-orbit-controls')).toBeInTheDocument()
    })

    expect(screen.getByTestId('mock-orbit-controls')).toHaveAttribute('data-auto-rotate', 'true')
  })
})
