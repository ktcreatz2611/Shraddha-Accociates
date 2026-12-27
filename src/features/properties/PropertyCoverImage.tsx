import { Building2 } from 'lucide-react'
import { useState } from 'react'

import { buildCloudinarySrcSet, getResponsiveCloudinaryUrl } from '@/lib/cloudinaryUrl'
import { cn } from '@/lib/cn'

interface PropertyCoverImageProps {
  src: string | null | undefined
  alt: string
  width?: number
  className?: string
  aspectClassName?: string
  sizes?: string
  priority?: boolean
}

/**
 * Aspect-locked responsive property image with Cloudinary transforms and a clean
 * architectural fallback if the image is missing or fails to load.
 */
export function PropertyCoverImage({
  src,
  alt,
  width = 800,
  className,
  aspectClassName = 'aspect-[16/10]',
  sizes = '(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw',
  priority = false,
}: PropertyCoverImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const resolvedUrl = getResponsiveCloudinaryUrl(src, width)
  const srcSet = buildCloudinarySrcSet(src)
  const showFallback = !resolvedUrl || failedSrc === resolvedUrl

  return (
    <div
      className={cn(
        'relative w-full overflow-hidden bg-gradient-to-br from-navy via-[#172B4A] to-[#0B1729]',
        aspectClassName,
        className,
      )}
    >
      {showFallback ? (
        <div
          role={alt.trim() ? 'img' : undefined}
          aria-label={alt.trim() ? alt : undefined}
          aria-hidden={alt.trim() ? undefined : true}
          className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-alabaster/90"
        >
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-white/10">
            <Building2 className="h-6 w-6 text-[#EE9258]" aria-hidden="true" />
          </span>
          <span className="text-xs font-medium tracking-wide text-slate-300 uppercase">
            Shraddha Associates
          </span>
        </div>
      ) : (
        <img
          src={resolvedUrl}
          srcSet={srcSet}
          sizes={srcSet ? sizes : undefined}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => {
            setFailedSrc(resolvedUrl)
          }}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      )}
    </div>
  )
}
