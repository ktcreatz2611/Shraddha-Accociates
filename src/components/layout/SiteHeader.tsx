import { Menu } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'

import { BrandMark } from '@/components/BrandMark'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { cn } from '@/lib/cn'

const NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/properties', label: 'Properties', end: false },
  { to: '/contact', label: 'Contact', end: false },
] as const

/**
 * Sticky responsive public header with brand mark, primary navigation, theme toggle, and mobile drawer.
 */
export function SiteHeader() {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <header className="sticky top-0 z-40 border-b border-border-subtle bg-[var(--bg-header)] backdrop-blur-md">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          aria-label="Shraddha Associates — Home"
          className="inline-flex min-h-[44px] items-center rounded-lg py-1 focus-visible:outline-2"
        >
          <BrandMark />
        </Link>

        {/* Desktop navigation */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-2 md:flex">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'inline-flex min-h-[44px] items-center rounded-lg px-4 py-2 text-sm font-semibold transition-colors',
                  isActive
                    ? 'bg-[var(--accent-tint)] text-accent-text'
                    : 'text-ink-secondary hover:bg-muted hover:text-ink',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
          <div className="ml-2 pl-2 border-l border-border-subtle">
            <ThemeToggle />
          </div>
        </nav>

        {/* Mobile navigation drawer */}
        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                aria-label="Open navigation menu"
                data-testid="mobile-menu-button"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent title="Navigation" data-testid="mobile-nav-drawer">
              <nav aria-label="Mobile navigation" className="flex flex-col gap-2">
                {NAV_ITEMS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => {
                      setMobileOpen(false)
                    }}
                    className={({ isActive }) =>
                      cn(
                        'inline-flex min-h-[44px] items-center rounded-xl px-4 py-3 text-base font-semibold transition-colors',
                        isActive
                          ? 'bg-[var(--accent-tint)] text-accent-text'
                          : 'text-ink hover:bg-muted',
                      )
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </nav>

              <div className="mt-auto border-t border-border-subtle pt-5">
                <p className="text-xs font-semibold tracking-wider text-ink-muted uppercase">
                  Greater Noida Office
                </p>
                <p className="mt-1.5 text-sm text-ink-secondary">
                  Office No. 216, 2nd Floor, MSX Tower-2, Alpha-1, Greater Noida
                </p>
                <div className="mt-4">
                  <ThemeToggle showLabel className="w-full justify-center" />
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}
