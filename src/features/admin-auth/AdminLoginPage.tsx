import { AlertCircle, ArrowLeft, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react'
import { type SyntheticEvent, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'

import { BrandMark } from '@/components/BrandMark'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/features/admin-auth/auth-context'
import { loginSchema, sanitizeAdminReturnPath } from '@/features/admin-auth/schemas'
import { getSupabaseClient } from '@/lib/supabase'

function mapAuthErrorMessage(error: {
  message?: string | undefined
  status?: number | undefined
}): string {
  const lower = (error.message ?? '').toLowerCase()
  if (error.status === 429 || lower.includes('rate limit') || lower.includes('too many')) {
    return 'Too many sign-in attempts. Please wait a minute and try again.'
  }
  if (lower.includes('invalid login credentials') || lower.includes('invalid credentials')) {
    return 'Invalid email address or password. Please check your credentials and try again.'
  }
  if (lower.includes('email not confirmed')) {
    return 'Your email address has not been confirmed yet. Contact a Super Admin.'
  }
  return 'Sign-in failed. Please verify your credentials and try again.'
}

/**
 * Accessible, Zod-validated Partner Admin login page.
 */
export function AdminLoginPage() {
  const { status, profile, authError, clearAuthError } = useAuth()
  const location = useLocation()

  const locationState = location.state as { from?: unknown } | null
  const redirectTo = sanitizeAdminReturnPath(locationState?.from)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (status === 'authenticated' && profile?.is_active) {
    return <Navigate to={redirectTo} replace />
  }

  const displayedError = submitError ?? authError

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitError(null)
    clearAuthError()

    const parsed = loginSchema.safeParse({ email, password })
    if (!parsed.success) {
      const nextErrors: { email?: string; password?: string } = {}
      for (const issue of parsed.error.issues) {
        const field = issue.path[0]
        if (field === 'email' && !nextErrors.email) nextErrors.email = issue.message
        if (field === 'password' && !nextErrors.password) nextErrors.password = issue.message
      }
      setFieldErrors(nextErrors)
      return
    }

    setFieldErrors({})
    setIsSubmitting(true)

    try {
      const supabase = getSupabaseClient()
      const { error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      })

      if (error) {
        setSubmitError(mapAuthErrorMessage(error))
        return
      }

      // AuthProvider listens for the session, verifies `admin_profiles` (signing out
      // inactive/unauthorized accounts with an error alert), and triggers the redirect
      // above once the active profile is confirmed.
    } catch {
      setSubmitError('Unable to reach the authentication service. Please try again shortly.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      data-testid="admin-login-route"
      className="flex min-h-screen flex-col bg-canvas text-ink"
    >
      <header className="flex items-center justify-between gap-4 border-b border-border-subtle bg-surface/80 px-4 py-3 backdrop-blur-sm sm:px-6 lg:px-8">
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-2 text-sm font-semibold text-ink-secondary transition-colors hover:bg-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Public Website</span>
        </Link>
        <ThemeToggle />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex flex-col items-center text-center">
            <BrandMark />
            <Badge variant="gold" className="mt-5">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Partner Portal</span>
            </Badge>
          </div>

          <Card>
            <CardHeader>
              <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
                Admin Login
              </h1>
              <p className="text-sm text-ink-secondary">
                Sign in with your authorized Shraddha Associates partner credentials.
              </p>
            </CardHeader>

            <CardContent>
              {displayedError ? (
                <div
                  role="alert"
                  data-testid="login-error-alert"
                  className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-300 bg-red-50 px-3.5 py-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{displayedError}</span>
                </div>
              ) : null}

              <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="admin-login-email" required>
                    Email Address
                  </Label>
                  <Input
                    id="admin-login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="partner@shraddhaassociates.in"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      if (fieldErrors.email) {
                        setFieldErrors((prev) => ({ ...prev, email: '' }))
                      }
                    }}
                    hasError={Boolean(fieldErrors.email)}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'admin-login-email-error' : undefined}
                    disabled={isSubmitting}
                  />
                  {fieldErrors.email ? (
                    <p
                      id="admin-login-email-error"
                      role="alert"
                      className="text-xs font-medium text-red-700 dark:text-red-300"
                    >
                      {fieldErrors.email}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="admin-login-password" required>
                    Password
                  </Label>
                  <div className="relative">
                    <Input
                      id="admin-login-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      className="pr-12"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value)
                        if (fieldErrors.password) {
                          setFieldErrors((prev) => ({ ...prev, password: '' }))
                        }
                      }}
                      hasError={Boolean(fieldErrors.password)}
                      aria-invalid={Boolean(fieldErrors.password)}
                      aria-describedby={
                        fieldErrors.password ? 'admin-login-password-error' : undefined
                      }
                      disabled={isSubmitting}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setShowPassword((prev) => !prev)
                      }}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      className="absolute top-0 right-0 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-r-lg text-ink-secondary transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--focus-ring)]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.password ? (
                    <p
                      id="admin-login-password-error"
                      role="alert"
                      className="text-xs font-medium text-red-700 dark:text-red-300"
                    >
                      {fieldErrors.password}
                    </p>
                  ) : null}
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  className="mt-2 w-full"
                  disabled={isSubmitting}
                  data-testid="login-submit-button"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Signing in&hellip;</span>
                    </>
                  ) : (
                    <span>Sign In to Partner Portal</span>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          <p className="mt-6 text-center text-xs text-ink-muted">
            Office No. 216, 2nd Floor, MSX Tower-2, Alpha-1, Greater Noida
          </p>
        </div>
      </main>
    </div>
  )
}
