import { Activity, ArrowRight, ShieldCheck, Users } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/features/admin-auth/auth-context'

/**
 * Protected `/admin` overview shell greeting the signed-in partner.
 * Live Master Activity Dashboard metrics and audit feed arrive in Step 8.
 */
export function AdminDashboardPage() {
  const { profile } = useAuth()
  const roleLabel = profile?.role === 'super_admin' ? 'Super Admin' : 'Partner Admin'

  return (
    <div data-testid="admin-route" className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="accent">Partner Portal</Badge>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Dashboard Overview
          </h1>
          <p className="mt-2 text-base text-ink-secondary">
            Welcome back,{' '}
            <span className="font-semibold text-ink">{profile?.full_name ?? 'Partner'}</span>. You
            are signed in as <span className="font-semibold text-ink">{roleLabel}</span>.
          </p>
        </div>
        <Button asChild variant="primary">
          <Link to="/admin/team">
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>Manage Partner Team</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-accent-text">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              <CardTitle>Active Session Details</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-ink-secondary">
            <div className="flex items-center justify-between gap-4 border-b border-border-subtle pb-2">
              <span className="font-medium text-ink-muted">Partner</span>
              <span className="font-semibold text-ink">{profile?.full_name}</span>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-border-subtle pb-2">
              <span className="font-medium text-ink-muted">Email</span>
              <span className="truncate font-mono text-xs text-ink sm:text-sm">
                {profile?.email}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-border-subtle pb-2">
              <span className="font-medium text-ink-muted">Role</span>
              <Badge variant={profile?.role === 'super_admin' ? 'gold' : 'default'}>
                {roleLabel}
              </Badge>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="font-medium text-ink-muted">Office</span>
              <span className="text-right text-ink">MSX Tower-2, Alpha-1, Greater Noida</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-gold-text">
              <Activity className="h-5 w-5" aria-hidden="true" />
              <CardTitle>Live Activity Dashboard</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-sm leading-relaxed text-ink-secondary">
            <p>
              The live Master Activity Dashboard — featuring per-partner metrics, the real-time
              immutable audit feed, Before/After JSON diff inspector, free-tier health monitor, and
              one-click backup export — arrives in <strong className="text-ink">Step 8</strong>.
            </p>
            <p>
              All admin account changes made today are already recorded automatically by PostgreSQL
              triggers in <code className="font-mono text-xs text-ink">admin_audit_logs</code>.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
