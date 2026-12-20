import { cn } from '@/lib/cn'

interface BrandMarkProps {
  className?: string
  showSubtitle?: boolean
  inverted?: boolean
}

/**
 * Shraddha Associates architectural SVG brand mark and wordmark.
 */
export function BrandMark({
  className,
  showSubtitle = true,
  inverted = false,
}: BrandMarkProps) {
  return (
    <span className={cn('inline-flex items-center gap-3', className)}>
      <svg
        width="40"
        height="40"
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="h-10 w-10 shrink-0 rounded-xl shadow-xs"
      >
        <rect width="64" height="64" rx="14" fill="#0F1E36" />
        <path d="M16 50V22L30 12V50H16Z" fill="#F8F7F4" />
        <path d="M32 50V18L48 26V50H32Z" fill="#D96B27" />
        <rect x="20" y="25" width="6" height="4" rx="0.5" fill="#0F1E36" />
        <rect x="20" y="33" width="6" height="4" rx="0.5" fill="#0F1E36" />
        <rect x="37" y="28" width="6" height="4" rx="0.5" fill="#0F1E36" />
        <rect x="37" y="36" width="6" height="4" rx="0.5" fill="#0F1E36" />
        <path d="M12 50H52" stroke="#C6A15B" strokeWidth="2.5" strokeLinecap="round" />
      </svg>

      <span className="flex flex-col leading-tight">
        <span
          className={cn(
            'font-display text-lg font-bold tracking-tight',
            inverted ? 'text-alabaster' : 'text-ink',
          )}
        >
          Shraddha Associates
        </span>
        {showSubtitle ? (
          <span
            className={cn(
              'text-[11px] font-medium tracking-wider uppercase',
              inverted ? 'text-gold' : 'text-accent-text',
            )}
          >
            Greater Noida Real Estate
          </span>
        ) : null}
      </span>
    </span>
  )
}
