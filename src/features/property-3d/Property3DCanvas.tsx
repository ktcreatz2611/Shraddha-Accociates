import { OrbitControls } from '@react-three/drei'
import { Canvas, type ThreeEvent, useThree } from '@react-three/fiber'
import { type ComponentRef, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

import type { LayoutRoomZone } from '@/features/property-3d/layoutPresets'
import type { ViewerMode } from '@/features/property-3d/Property3DFallback'
import type { ThreeDConfig } from '@/lib/propertyFormat'

interface Property3DCanvasProps {
  mode: ViewerMode
  config: ThreeDConfig
  zones: readonly LayoutRoomZone[]
  selectedZoneId: string
  onSelectZone: (zoneId: string) => void
  reducedMotion: boolean
  resetSignal: number
  onContextLoss: () => void
}

const TOWER_CAMERA = new THREE.Vector3(7.4, 5.2, 8.6)
const TOWER_TARGET = new THREE.Vector3(0, 2.2, 0)
const LAYOUT_CAMERA = new THREE.Vector3(0.2, 6.8, 6.8)
const LAYOUT_TARGET = new THREE.Vector3(0, 0.2, 0)

function CameraRig({
  mode,
  resetSignal,
  reducedMotion,
}: {
  mode: ViewerMode
  resetSignal: number
  reducedMotion: boolean
}) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null)
  const { camera } = useThree()
  const lastModeRef = useRef(mode)
  const lastResetRef = useRef(resetSignal)

  useEffect(() => {
    const modeChanged = lastModeRef.current !== mode
    const resetChanged = lastResetRef.current !== resetSignal
    if (!modeChanged && !resetChanged) return
    lastModeRef.current = mode
    lastResetRef.current = resetSignal

    const targetPos = mode === 'tower' ? TOWER_CAMERA : LAYOUT_CAMERA
    const lookTarget = mode === 'tower' ? TOWER_TARGET : LAYOUT_TARGET
    camera.position.copy(targetPos)
    if (controlsRef.current) {
      controlsRef.current.target.copy(lookTarget)
      controlsRef.current.update()
    }
  }, [mode, resetSignal, camera])

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableZoom
      minDistance={mode === 'tower' ? 5.2 : 4.2}
      maxDistance={mode === 'tower' ? 16 : 13}
      minPolarAngle={Math.PI / 10}
      maxPolarAngle={Math.PI / 2.15}
      autoRotate={!reducedMotion && mode === 'tower'}
      autoRotateSpeed={0.55}
      enableDamping={!reducedMotion}
      dampingFactor={0.08}
      target={
        mode === 'tower'
          ? [TOWER_TARGET.x, TOWER_TARGET.y, TOWER_TARGET.z]
          : [LAYOUT_TARGET.x, LAYOUT_TARGET.y, LAYOUT_TARGET.z]
      }
    />
  )
}

function TowerStackScene({ config }: { config: ThreeDConfig }) {
  const renderedFloors = Math.min(config.tower_floors, 24)
  const floorHeight = renderedFloors > 14 ? 0.22 : 0.34
  const floorGap = renderedFloors > 14 ? 0.06 : 0.08
  const step = floorHeight + floorGap
  const highlightedIndex =
    config.highlighted_floor === 0
      ? 0
      : Math.min(
          renderedFloors,
          Math.max(1, Math.round((config.highlighted_floor / Math.max(1, config.tower_floors)) * renderedFloors)),
        )

  return (
    <group position={[0, -0.2, 0]}>
      {/* Ground Plinth */}
      <mesh position={[0, -0.18, 0]} receiveShadow>
        <boxGeometry args={[6.6, 0.32, 6.6]} />
        <meshStandardMaterial color="#0F1E36" roughness={0.78} metalness={0.12} />
      </mesh>
      <mesh position={[0, 0.01, 0]} receiveShadow>
        <boxGeometry args={[5.5, 0.08, 5.5]} />
        <meshStandardMaterial color="#C6A15B" roughness={0.45} metalness={0.4} />
      </mesh>

      {/* Stacked Tower Floors */}
      {Array.from({ length: renderedFloors }, (_, i) => {
        const floorNum = i + 1
        const isHighlighted = floorNum === highlightedIndex
        const y = 0.26 + i * step
        return (
          <group key={floorNum} position={[0, y, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[isHighlighted ? 3.55 : 3.25, floorHeight, isHighlighted ? 3.55 : 3.25]} />
              <meshStandardMaterial
                color={isHighlighted ? '#D96B27' : i % 2 === 0 ? '#E5E0D5' : '#D5DADF'}
                emissive={isHighlighted ? '#D96B27' : '#000000'}
                emissiveIntensity={isHighlighted ? 0.35 : 0}
                roughness={0.42}
                metalness={0.18}
              />
            </mesh>
            {/* Glazed Band */}
            <mesh position={[0.04, 0, 0.04]}>
              <boxGeometry
                args={[
                  isHighlighted ? 3.58 : 3.28,
                  floorHeight * 0.48,
                  isHighlighted ? 3.58 : 3.28,
                ]}
              />
              <meshStandardMaterial
                color={isHighlighted ? '#FFE2CC' : '#4E7FA6'}
                roughness={0.15}
                metalness={0.5}
                transparent
                opacity={isHighlighted ? 0.4 : 0.55}
              />
            </mesh>
          </group>
        )
      })}

      {/* Roof Cap */}
      <mesh position={[0, 0.2 + renderedFloors * step + 0.14, 0]} castShadow>
        <boxGeometry args={[3.5, 0.14, 3.5]} />
        <meshStandardMaterial color="#1E293B" roughness={0.4} metalness={0.4} />
      </mesh>
    </group>
  )
}

function FloorPlateScene({
  zones,
  selectedZoneId,
  onSelectZone,
}: {
  zones: readonly LayoutRoomZone[]
  selectedZoneId: string
  onSelectZone: (zoneId: string) => void
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null)

  const handleClick = (zoneId: string) => (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    onSelectZone(zoneId)
  }

  return (
    <group position={[0, 0, 0]}>
      {/* Base Architectural Slab */}
      <mesh position={[0, -0.1, 0]} receiveShadow>
        <boxGeometry args={[7.4, 0.2, 5.4]} />
        <meshStandardMaterial color="#0F1E36" roughness={0.8} metalness={0.12} />
      </mesh>
      <mesh position={[0, 0.01, 0]} receiveShadow>
        <boxGeometry args={[7.0, 0.04, 5.0]} />
        <meshStandardMaterial color="#E8E4DA" roughness={0.65} metalness={0.05} />
      </mesh>

      {zones.map((zone) => {
        const isSelected = zone.id === selectedZoneId
        const isHovered = zone.id === hoveredId
        const activeHeight = isSelected ? zone.height + 0.18 : zone.height
        return (
          <mesh
            key={zone.id}
            position={[zone.center[0], activeHeight / 2 + 0.03, zone.center[1]]}
            castShadow
            receiveShadow
            onClick={handleClick(zone.id)}
            onPointerOver={(event) => {
              event.stopPropagation()
              setHoveredId(zone.id)
              document.body.style.cursor = 'pointer'
            }}
            onPointerOut={(event) => {
              event.stopPropagation()
              setHoveredId(null)
              document.body.style.cursor = 'auto'
            }}
          >
            <boxGeometry args={[zone.size[0] - 0.12, activeHeight, zone.size[1] - 0.12]} />
            <meshStandardMaterial
              color={zone.color}
              emissive={isSelected ? zone.color : isHovered ? '#C6A15B' : '#000000'}
              emissiveIntensity={isSelected ? 0.35 : isHovered ? 0.18 : 0}
              roughness={0.38}
              metalness={0.2}
            />
          </mesh>
        )
      })}
    </group>
  )
}

/**
 * Lazy-loaded Three.js / React Three Fiber scene for property Tower Stack and Floor-Plate views.
 */
export default function Property3DCanvas({
  mode,
  config,
  zones,
  selectedZoneId,
  onSelectZone,
  reducedMotion,
  resetSignal,
  onContextLoss,
}: Property3DCanvasProps) {
  const cleanupRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    return () => {
      document.body.style.cursor = 'auto'
      cleanupRef.current?.()
    }
  }, [])

  const initialPos = mode === 'tower' ? TOWER_CAMERA : LAYOUT_CAMERA

  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ position: [initialPos.x, initialPos.y, initialPos.z], fov: 42 }}
      onCreated={({ gl }) => {
        const canvasEl = gl.domElement
        const handleContextLost = (event: Event) => {
          event.preventDefault()
          onContextLoss()
        }
        canvasEl.addEventListener('webglcontextlost', handleContextLost, false)
        cleanupRef.current = () => {
          canvasEl.removeEventListener('webglcontextlost', handleContextLost, false)
        }
      }}
    >
      <color attach="background" args={['#0F1E36']} />
      <ambientLight intensity={0.8} />
      <directionalLight position={[10, 14, 10]} intensity={1.3} castShadow />
      <directionalLight position={[-8, 6, -6]} intensity={0.45} color="#C6A15B" />
      <hemisphereLight args={['#F8F7F4', '#1E293B', 0.4]} />

      {mode === 'tower' ? (
        <TowerStackScene config={config} />
      ) : (
        <FloorPlateScene
          zones={zones}
          selectedZoneId={selectedZoneId}
          onSelectZone={onSelectZone}
        />
      )}

      <CameraRig mode={mode} resetSignal={resetSignal} reducedMotion={reducedMotion} />
    </Canvas>
  )
}
