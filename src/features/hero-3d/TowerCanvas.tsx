import { OrbitControls } from '@react-three/drei'
import { Canvas, type ThreeEvent, useThree } from '@react-three/fiber'
import { type ComponentRef, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

import { TOWER_ZONES, type TowerZoneId } from '@/features/hero-3d/towerZones'

interface TowerCanvasProps {
  selectedZone: TowerZoneId
  onSelectZone: (zone: TowerZoneId) => void
  reducedMotion: boolean
  resetSignal: number
  onContextLoss: () => void
}

const DEFAULT_CAMERA_POS = new THREE.Vector3(8.2, 5.8, 9.2)
const DEFAULT_TARGET = new THREE.Vector3(0, 2.2, 0)

interface CameraControllerProps {
  resetSignal: number
  selectedZone: TowerZoneId
  reducedMotion: boolean
  hoveredZone: TowerZoneId | null
}

function CameraController({
  resetSignal,
  selectedZone,
  reducedMotion,
  hoveredZone,
}: CameraControllerProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null)
  const { camera } = useThree()
  const lastResetRef = useRef(resetSignal)

  useEffect(() => {
    if (lastResetRef.current === resetSignal) return
    lastResetRef.current = resetSignal
    camera.position.copy(DEFAULT_CAMERA_POS)
    if (controlsRef.current) {
      controlsRef.current.target.copy(DEFAULT_TARGET)
      controlsRef.current.update()
    }
  }, [resetSignal, camera])

  useEffect(() => {
    const zone = TOWER_ZONES.find((item) => item.id === selectedZone)
    if (!zone || !controlsRef.current) return
    controlsRef.current.target.set(
      zone.cameraTarget[0],
      zone.cameraTarget[1],
      zone.cameraTarget[2],
    )
    controlsRef.current.update()
  }, [selectedZone])

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableZoom
      minDistance={6.5}
      maxDistance={15}
      minPolarAngle={Math.PI / 6}
      maxPolarAngle={Math.PI / 2.18}
      autoRotate={!reducedMotion && hoveredZone === null}
      autoRotateSpeed={0.65}
      enableDamping={!reducedMotion}
      dampingFactor={0.08}
      target={[DEFAULT_TARGET.x, DEFAULT_TARGET.y, DEFAULT_TARGET.z]}
    />
  )
}

interface TowerArchitectureProps {
  selectedZone: TowerZoneId
  hoveredZone: TowerZoneId | null
  onHoverZone: (zone: TowerZoneId | null) => void
  onSelectZone: (zone: TowerZoneId) => void
}

function TowerArchitecture({
  selectedZone,
  hoveredZone,
  onHoverZone,
  onSelectZone,
}: TowerArchitectureProps) {
  const handleSelect = (zone: TowerZoneId) => (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    onSelectZone(zone)
  }

  const handlePointerOver = (zone: TowerZoneId) => (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    onHoverZone(zone)
    document.body.style.cursor = 'pointer'
  }

  const handlePointerOut = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    onHoverZone(null)
    document.body.style.cursor = 'auto'
  }

  const isActive = (zone: TowerZoneId) => selectedZone === zone || hoveredZone === zone

  return (
    <group position={[0, -0.4, 0]}>
      {/* Landscaped Architectural Plinth */}
      <mesh position={[0, -0.15, 0]} receiveShadow>
        <boxGeometry args={[6.4, 0.3, 6.4]} />
        <meshStandardMaterial color="#0F1E36" roughness={0.75} metalness={0.15} />
      </mesh>
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <boxGeometry args={[5.6, 0.08, 5.6]} />
        <meshStandardMaterial color="#C6A15B" roughness={0.45} metalness={0.45} />
      </mesh>

      {/* ZONE 1: Commercial Retail Podium (G - 2) */}
      <group
        onClick={handleSelect('podium')}
        onPointerOver={handlePointerOver('podium')}
        onPointerOut={handlePointerOut}
      >
        {/* Podium Core */}
        <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.4, 1.15, 4.4]} />
          <meshStandardMaterial
            color={isActive('podium') ? '#D96B27' : '#263C5E'}
            emissive={isActive('podium') ? '#D96B27' : '#000000'}
            emissiveIntensity={selectedZone === 'podium' ? 0.28 : hoveredZone === 'podium' ? 0.16 : 0}
            roughness={0.35}
            metalness={0.3}
          />
        </mesh>
        {/* Podium Glazed Curtain Bay */}
        <mesh position={[0.25, 0.65, 0.25]}>
          <boxGeometry args={[4.48, 0.72, 4.48]} />
          <meshStandardMaterial
            color="#8ECAE6"
            roughness={0.15}
            metalness={0.6}
            transparent
            opacity={0.48}
          />
        </mesh>
        {/* Podium Copper Cornice */}
        <mesh position={[0, 1.26, 0]} castShadow>
          <boxGeometry args={[4.7, 0.1, 4.7]} />
          <meshStandardMaterial color="#D96B27" roughness={0.35} metalness={0.55} />
        </mesh>
      </group>

      {/* ZONE 2: Mid-Rise 2BHK & 3BHK Flats (Floors 3 - 10) */}
      <group
        onClick={handleSelect('residences')}
        onPointerOver={handlePointerOver('residences')}
        onPointerOut={handlePointerOut}
      >
        {[0, 1, 2, 3, 4].map((floorIdx) => {
          const y = 1.6 + floorIdx * 0.48
          return (
            <group key={floorIdx} position={[0, y, 0]}>
              {/* Floor Plate */}
              <mesh castShadow receiveShadow>
                <boxGeometry args={[3.2, 0.36, 3.2]} />
                <meshStandardMaterial
                  color={isActive('residences') ? '#EFE6D2' : '#E5E0D5'}
                  emissive={isActive('residences') ? '#C6A15B' : '#000000'}
                  emissiveIntensity={
                    selectedZone === 'residences' ? 0.2 : hoveredZone === 'residences' ? 0.12 : 0
                  }
                  roughness={0.5}
                  metalness={0.12}
                />
              </mesh>
              {/* Cutaway Glass Bay */}
              <mesh position={[0.18, 0.02, 0.18]}>
                <boxGeometry args={[2.95, 0.26, 2.95]} />
                <meshStandardMaterial
                  color="#487EA8"
                  roughness={0.18}
                  metalness={0.5}
                  transparent
                  opacity={0.62}
                />
              </mesh>
              {/* Wrap-around Balcony Slab */}
              <mesh position={[0, -0.17, 0]}>
                <boxGeometry args={[3.55, 0.06, 3.55]} />
                <meshStandardMaterial
                  color={isActive('residences') ? '#C6A15B' : '#334155'}
                  roughness={0.4}
                  metalness={0.4}
                />
              </mesh>
            </group>
          )
        })}

        {/* Vertical Architectural Structural Fins */}
        <mesh position={[-1.65, 2.55, 1.65]} castShadow>
          <boxGeometry args={[0.16, 2.5, 0.16]} />
          <meshStandardMaterial color="#0F1E36" roughness={0.4} metalness={0.4} />
        </mesh>
        <mesh position={[1.65, 2.55, -1.65]} castShadow>
          <boxGeometry args={[0.16, 2.5, 0.16]} />
          <meshStandardMaterial color="#0F1E36" roughness={0.4} metalness={0.4} />
        </mesh>
      </group>

      {/* ZONE 3: Upper Executive Suites & Penthouse (Floors 11 - 14) */}
      <group
        onClick={handleSelect('penthouse')}
        onPointerOver={handlePointerOver('penthouse')}
        onPointerOut={handlePointerOut}
      >
        {/* Sky Deck Transition Slab */}
        <mesh position={[0, 3.9, 0]} castShadow>
          <boxGeometry args={[3.4, 0.12, 3.4]} />
          <meshStandardMaterial color="#C6A15B" roughness={0.35} metalness={0.5} />
        </mesh>

        {/* Setback Executive Volumes */}
        <mesh position={[-0.15, 4.35, -0.15]} castShadow receiveShadow>
          <boxGeometry args={[2.35, 0.78, 2.35]} />
          <meshStandardMaterial
            color={isActive('penthouse') ? '#EE9258' : '#1E293B'}
            emissive={isActive('penthouse') ? '#D96B27' : '#000000'}
            emissiveIntensity={
              selectedZone === 'penthouse' ? 0.28 : hoveredZone === 'penthouse' ? 0.16 : 0
            }
            roughness={0.35}
            metalness={0.35}
          />
        </mesh>
        <mesh position={[0.1, 4.98, 0.1]} castShadow>
          <boxGeometry args={[1.75, 0.48, 1.75]} />
          <meshStandardMaterial
            color={isActive('penthouse') ? '#F8F7F4' : '#334155'}
            emissive={isActive('penthouse') ? '#C6A15B' : '#000000'}
            emissiveIntensity={selectedZone === 'penthouse' ? 0.2 : 0}
            roughness={0.3}
            metalness={0.4}
          />
        </mesh>

        {/* Rooftop Pergola Louvers & Spire */}
        <mesh position={[0.1, 5.26, 0.1]}>
          <boxGeometry args={[2.05, 0.08, 2.05]} />
          <meshStandardMaterial color="#D96B27" roughness={0.3} metalness={0.65} />
        </mesh>
        <mesh position={[0.1, 5.65, 0.1]}>
          <cylinderGeometry args={[0.04, 0.07, 0.75, 8]} />
          <meshStandardMaterial color="#C6A15B" roughness={0.25} metalness={0.8} />
        </mesh>
      </group>
    </group>
  )
}

/**
 * Lazy-loaded Three.js / React Three Fiber architectural cutaway tower scene.
 */
export default function TowerCanvas({
  selectedZone,
  onSelectZone,
  reducedMotion,
  resetSignal,
  onContextLoss,
}: TowerCanvasProps) {
  const [hoveredZone, setHoveredZone] = useState<TowerZoneId | null>(null)
  const cleanupRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    return () => {
      document.body.style.cursor = 'auto'
      if (cleanupRef.current) {
        cleanupRef.current()
      }
    }
  }, [])

  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ position: [DEFAULT_CAMERA_POS.x, DEFAULT_CAMERA_POS.y, DEFAULT_CAMERA_POS.z], fov: 40 }}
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
      <ambientLight intensity={0.75} />
      <directionalLight position={[10, 14, 10]} intensity={1.35} castShadow />
      <directionalLight position={[-8, 6, -6]} intensity={0.45} color="#C6A15B" />
      <hemisphereLight args={['#F8F7F4', '#1E293B', 0.4]} />

      <TowerArchitecture
        selectedZone={selectedZone}
        hoveredZone={hoveredZone}
        onHoverZone={setHoveredZone}
        onSelectZone={onSelectZone}
      />

      <CameraController
        resetSignal={resetSignal}
        selectedZone={selectedZone}
        reducedMotion={reducedMotion}
        hoveredZone={hoveredZone}
      />
    </Canvas>
  )
}
