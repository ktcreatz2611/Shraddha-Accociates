import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Children, isValidElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Property3DViewer } from '@/features/property-3d/Property3DViewer'
import * as webglSupport from '@/lib/webglSupport'

const orbitControlsSpy = vi.fn()

vi.mock('@react-three/fiber', () => ({
  Canvas: ({ children }: { children: ReactNode }) => {
    const controlsOnly = Children.toArray(children).filter(
      (child) =>
        isValidElement(child) &&
        typeof child.type === 'function' &&
        child.type.name === 'CameraRig',
    )
    return <div data-testid="mock-property-r3f-canvas">{controlsOnly}</div>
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
    return <div data-testid="mock-property-orbit-controls" data-auto-rotate={String(props.autoRotate)} />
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

const SAMPLE_CONFIG = {
  tower_floors: 14,
  highlighted_floor: 6,
  unit_layout_preset: '3bhk' as const,
}

describe('Property3DViewer', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    orbitControlsSpy.mockClear()
  })

  it('renders the static architectural fallback when WebGL is unavailable', () => {
    mockMatchMedia(false)
    vi.spyOn(webglSupport, 'isWebGLAvailable').mockReturnValue(false)

    render(
      <Property3DViewer
        config={SAMPLE_CONFIG}
        propertyTitle="Sunlit 3BHK Corner Residence"
        floorNumber={6}
      />,
    )

    const fallback = screen.getByTestId('property-3d-fallback')
    expect(fallback).toBeInTheDocument()
    expect(fallback).toHaveAttribute('data-fallback-reason', 'unavailable')
    expect(screen.getByTestId('tower-info-summary')).toHaveTextContent('Floor 6')
    expect(screen.getByTestId('tower-info-summary')).toHaveTextContent('14-floor')
    expect(screen.queryByTestId('mock-property-r3f-canvas')).not.toBeInTheDocument()
  })

  it('toggles between Tower Stack and Floor-Plate Layout and supports keyboard room selection', async () => {
    const user = userEvent.setup()
    mockMatchMedia(false)
    vi.spyOn(webglSupport, 'isWebGLAvailable').mockReturnValue(false)

    render(
      <Property3DViewer config={SAMPLE_CONFIG} propertyTitle="Sunlit 3BHK Corner Residence" />,
    )

    const layoutBtn = screen.getByTestId('mode-btn-layout')
    await user.click(layoutBtn)

    expect(screen.getByTestId('property-3d-viewer')).toHaveAttribute('data-viewer-mode', 'layout')
    expect(screen.getByTestId('layout-zone-detail')).toHaveTextContent('Living & Dining Hall')

    const masterBtn = screen.getByTestId('layout-zone-master-bed')
    masterBtn.focus()
    await user.keyboard('{Enter}')
    expect(masterBtn).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('layout-zone-detail')).toHaveTextContent('Master Bedroom Suite')

    const balconyBtn = screen.getByTestId('layout-zone-balcony')
    balconyBtn.focus()
    await user.keyboard(' ')
    expect(balconyBtn).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('layout-zone-detail')).toHaveTextContent('Panoramic Balcony')

    await user.click(screen.getByTestId('mode-btn-tower'))
    expect(screen.getByTestId('property-3d-viewer')).toHaveAttribute('data-viewer-mode', 'tower')
  })

  it('disables auto-rotation when prefers-reduced-motion is enabled', async () => {
    mockMatchMedia(true)
    vi.spyOn(webglSupport, 'isWebGLAvailable').mockReturnValue(true)

    render(
      <Property3DViewer config={SAMPLE_CONFIG} propertyTitle="Sunlit 3BHK Corner Residence" />,
    )

    expect(screen.getByTestId('property-3d-viewer')).toHaveAttribute('data-reduced-motion', 'true')

    await waitFor(() => {
      expect(screen.getByTestId('mock-property-orbit-controls')).toBeInTheDocument()
    })

    expect(screen.getByTestId('mock-property-orbit-controls')).toHaveAttribute(
      'data-auto-rotate',
      'false',
    )
    expect(orbitControlsSpy).toHaveBeenCalledWith(expect.objectContaining({ autoRotate: false }))
  })

  it('enables auto-rotation in tower mode when prefers-reduced-motion is off', async () => {
    mockMatchMedia(false)
    vi.spyOn(webglSupport, 'isWebGLAvailable').mockReturnValue(true)

    render(
      <Property3DViewer config={SAMPLE_CONFIG} propertyTitle="Sunlit 3BHK Corner Residence" />,
    )

    expect(screen.getByTestId('property-3d-viewer')).toHaveAttribute('data-reduced-motion', 'false')

    await waitFor(() => {
      expect(screen.getByTestId('mock-property-orbit-controls')).toBeInTheDocument()
    })

    expect(screen.getByTestId('mock-property-orbit-controls')).toHaveAttribute(
      'data-auto-rotate',
      'true',
    )
  })
})
