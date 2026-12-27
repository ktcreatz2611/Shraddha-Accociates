import { OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

interface Panorama360CanvasProps {
  imageUrl: string
  reducedMotion: boolean
  onErrorFallback: () => void
}

function EquirectangularSphere({
  imageUrl,
  onTextureError,
}: {
  imageUrl: string
  onTextureError: () => void
}) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null)

  useEffect(() => {
    let active = true
    const loader = new THREE.TextureLoader()
    loader.setCrossOrigin('anonymous')

    loader.load(
      imageUrl,
      (loaded) => {
        if (!active) {
          loaded.dispose()
          return
        }
        loaded.colorSpace = THREE.SRGBColorSpace
        loaded.mapping = THREE.EquirectangularReflectionMapping
        setTexture(loaded)
      },
      undefined,
      () => {
        if (active) {
          onTextureError()
        }
      },
    )

    return () => {
      active = false
    }
  }, [imageUrl, onTextureError])

  useEffect(() => {
    return () => {
      texture?.dispose()
    }
  }, [texture])

  if (!texture) return null

  return (
    <mesh scale={[-1, 1, 1]}>
      <sphereGeometry args={[12, 48, 32]} />
      <meshBasicMaterial map={texture} side={THREE.BackSide} />
    </mesh>
  )
}

/**
 * Lazy-loaded Three.js equirectangular 360° panorama sphere viewer.
 */
export default function Panorama360Canvas({
  imageUrl,
  reducedMotion,
  onErrorFallback,
}: Panorama360CanvasProps) {
  const cleanupRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    return () => {
      cleanupRef.current?.()
    }
  }, [])

  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 0.1], fov: 72 }}
      onCreated={({ gl }) => {
        const canvasEl = gl.domElement
        const handleContextLost = (event: Event) => {
          event.preventDefault()
          onErrorFallback()
        }
        canvasEl.addEventListener('webglcontextlost', handleContextLost, false)
        cleanupRef.current = () => {
          canvasEl.removeEventListener('webglcontextlost', handleContextLost, false)
        }
      }}
    >
      <color attach="background" args={['#0F1E36']} />
      <EquirectangularSphere imageUrl={imageUrl} onTextureError={onErrorFallback} />
      <OrbitControls
        enablePan={false}
        enableZoom={false}
        rotateSpeed={-0.35}
        autoRotate={!reducedMotion}
        autoRotateSpeed={0.3}
        enableDamping={!reducedMotion}
        dampingFactor={0.08}
      />
    </Canvas>
  )
}
