import { Moon, Sun } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import { useTheme } from '@/lib/theme-context'

interface ThemeToggleProps {
  className?: string
  showLabel?: boolean
}

/**
 * Accessible Light/Dark theme switcher persisted to `localStorage`.
 */
export function ThemeToggle({ className, showLabel = false }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'

  return (
    <Button
      variant="outline"
      size={showLabel ? 'md' : 'icon'}
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      aria-pressed={isDark}
      data-testid="theme-toggle"
      className={cn('shrink-0', className)}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-gold-text" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4 text-ink" aria-hidden="true" />
      )}
      {showLabel ? (
        <span className="text-sm font-medium">{isDark ? 'Light Mode' : 'Dark Mode'}</span>
      ) : null}
    </Button>
  )
}
