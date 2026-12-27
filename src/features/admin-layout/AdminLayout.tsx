import { useQuery } from '@tanstack/react-query'
import {
  Building2,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'

import { BrandMark } from '@/components/BrandMark'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { useAuth } from '@/features/admin-auth/auth-context'
import {
  ADMIN_NEW_INQUIRY_COUNT_KEY,
  fetchNewInquiryCount,
} from '@/features/admin-messages/api'
import { useInquiriesRealtime } from '@/features/admin-messages/useInquiriesRealtime'
import { cn } from '@/lib/cn'

const ADMIN_NAV_ITEMS = [
  { to: '/admin', label: 'Dashboard Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/properties', label: 'Properties', icon: Building2, end: false },
  { to: '/admin/messages', label: 'Messages & Visits', icon: MessageSquare, end: false },
  { to: '/admin/team', label: 'Partner Team', icon: Users, end: false },
] as const

interface AdminLayoutProps {
  children: ReactNode
}

function formatRoleLabel(role: 'super_admin' | 'partner_admin'): string {
  return role === 'super_admin' ? 'Super Admin' : 'Partner Admin'
}

/**
 * Isolated responsive admin shell with sidebar, topbar, role badge, theme toggle, and sign-out.
 * Displays ONLY real implemented routes (Dashboard Overview and Partner Team).
 */
export function AdminLayout({ children }: AdminLayoutProps) {
  const { status, profile, signOut } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)

  const isAuthenticated = status === 'authenticated'
  useInquiriesRealtime(isAuthenticated)

  const { data: newInquiryCount = 0 } = useQuery({
    queryKey: ADMIN_NEW_INQUIRY_COUNT_KEY,
    queryFn: fetchNewInquiryCount,
    enabled: isAuthenticated,
    staleTime: 30_000,
  })

  async function handleSignOut() {
    setIsSigningOut(true)
    try {
      await signOut()
      void navigate('/admin/login', { replace: true })
    } finally {
      setIsSigningOut(false)
    }
  }

  const roleLabel = profile ? formatRoleLabel(profile.role) : 'Admin'

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Desktop sidebar */}
      <aside className="hidden w-68 shrink-0 flex-col border-r border-border-subtle bg-navy text-alabaster lg:flex">
        <div className="flex h-18 items-center border-b border-white/15 px-5">
          <Link
            to="/admin"
            aria-label="Shraddha Associates Admin — Dashboard Overview"
            className="inline-flex min-h-[44px] items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EE9258]"
          >
            <BrandMark inverted showSubtitle={false} />
          </Link>
        </div>

        <nav aria-label="Admin navigation" className="flex flex-1 flex-col gap-1.5 p-4">
          <p className="mb-1 px-3 text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
            Partner Workspace
          </p>
          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'inline-flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EE9258]',
                    isActive
                      ? 'bg-[#D96B27] text-[#0F1E36]'
                      : 'text-slate-200 hover:bg-white/10 hover:text-alabaster',
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="flex-1 truncate">{item.label}</span>
                {item.to === '/admin/messages' && newInquiryCount > 0 ? (
                  <span
                    data-testid="admin-messages-unread-badge"
                    aria-label={`${String(newInquiryCount)} new inquiries`}
                    className="inline-flex min-w-6 items-center justify-center rounded-full bg-alabaster px-1.5 py-0.5 text-xs font-bold text-navy"
                  >
                    {newInquiryCount > 99 ? '99+' : String(newInquiryCount)}
                  </span>
                ) : null}
              </NavLink>
            )
          })}
        </nav>

        <div className="border-t border-white/15 p-4">
          <Link
            to="/"
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-white/20 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10 hover:text-alabaster focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EE9258]"
          >
            View Public Website
          </Link>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-18 items-center justify-between gap-3 border-b border-border-subtle bg-surface/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            {/* Mobile drawer trigger */}
            <div className="lg:hidden">
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Open admin navigation menu"
                    data-testid="admin-mobile-menu-button"
                  >
                    <Menu className="h-5 w-5" aria-hidden="true" />
                  </Button>
                </SheetTrigger>
                <SheetContent
                  title="Admin Menu"
                  description="Admin workspace navigation"
                  data-testid="admin-mobile-nav-drawer"
                >
                  <nav aria-label="Mobile admin navigation" className="flex flex-col gap-2">
                    {ADMIN_NAV_ITEMS.map((item) => {
                      const Icon = item.icon
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          end={item.end}
                          onClick={() => {
                            setMobileOpen(false)
                          }}
                          className={({ isActive }) =>
                            cn(
                              'inline-flex min-h-[44px] items-center gap-3 rounded-xl px-4 py-3 text-base font-semibold transition-colors',
                              isActive
                                ? 'bg-[var(--accent-tint)] text-accent-text'
                                : 'text-ink hover:bg-muted',
                            )
                          }
                        >
                          <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                          <span className="flex-1">{item.label}</span>
                          {item.to === '/admin/messages' && newInquiryCount > 0 ? (
                            <span
                              aria-label={`${String(newInquiryCount)} new inquiries`}
                              className="inline-flex min-w-6 items-center justify-center rounded-full bg-navy px-1.5 py-0.5 text-xs font-bold text-alabaster dark:bg-[#EE9258] dark:text-[#0F1E36]"
                            >
                              {newInquiryCount > 99 ? '99+' : String(newInquiryCount)}
                            </span>
                          ) : null}
                        </NavLink>
                      )
                    })}
                  </nav>

                  <div className="mt-auto space-y-3 border-t border-border-subtle pt-5">
                    <Link
                      to="/"
                      onClick={() => {
                        setMobileOpen(false)
                      }}
                      className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-border-strong px-4 text-sm font-semibold text-ink hover:bg-muted"
                    >
                      View Public Website
                    </Link>
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => void handleSignOut()}
                      disabled={isSigningOut}
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      <span>Sign Out</span>
                    </Button>
                  </div>
                </SheetContent>
              </Sheet>
            </div>

            {profile ? (
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span
                  data-testid="admin-topbar-name"
                  className="truncate text-sm font-semibold text-ink sm:text-base"
                >
                  {profile.full_name}
                </span>
                <Badge
                  variant={profile.role === 'super_admin' ? 'gold' : 'default'}
                  data-testid="admin-topbar-role"
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{roleLabel}</span>
                </Badge>
              </div>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <Button
              variant="outline"
              size="md"
              onClick={() => void handleSignOut()}
              disabled={isSigningOut}
              data-testid="admin-signout-button"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  )
}
