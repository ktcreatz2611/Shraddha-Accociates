import { Bell, CheckCircle2, Loader2 } from 'lucide-react'
import { type SubmitEvent, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import {
  propertyAlertFormSchema,
  type PropertyAlertFormValues,
} from '@/features/properties/alertMatcher'
import { getEnv } from '@/lib/env'
import {
  CATEGORY_LABELS,
  type PropertyCategory,
  TRANSACTION_LABELS,
  type TransactionType,
} from '@/lib/propertyFormat'

interface AlertSubmissionResult {
  subscribed: boolean
  alert_id: string | null
}

async function submitPropertyAlert(payload: PropertyAlertFormValues): Promise<AlertSubmissionResult> {
  const { VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY } = getEnv()
  const endpoint = `${VITE_SUPABASE_URL.replace(/\/$/, '')}/functions/v1/subscribe-alert`

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: VITE_SUPABASE_ANON_KEY,
    },
    body: JSON.stringify(payload),
  })

  let data: Record<string, unknown> = {}
  try {
    data = (await response.json()) as Record<string, unknown>
  } catch {
    data = {}
  }

  if (!response.ok) {
    const message =
      typeof data.error === 'string' && data.error.trim().length > 0
        ? data.error
        : response.status === 429
          ? 'Too many alert requests for this email. Please wait 15 minutes and try again.'
          : 'Could not save your alert right now. Please try again.'
    throw new Error(message)
  }

  return {
    subscribed: Boolean(data.subscribed),
    alert_id: typeof data.alert_id === 'string' ? data.alert_id : null,
  }
}

export function PropertyMatchAlertDialog() {
  const [open, setOpen] = useState(false)
  const [clientName, setClientName] = useState('')
  const [clientEmail, setClientEmail] = useState('')
  const [clientPhone, setClientPhone] = useState('')
  const [category, setCategory] = useState<'' | PropertyCategory>('')
  const [transactionType, setTransactionType] = useState<'' | TransactionType>('')
  const [maxPriceInr, setMaxPriceInr] = useState('')
  const [minBedrooms, setMinBedrooms] = useState('')
  const [sectorLocation, setSectorLocation] = useState('')
  const [websiteUrl, setWebsiteUrl] = useState('')

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)

  const resetForm = () => {
    setFieldErrors({})
    setSubmitError(null)
    setIsSuccess(false)
    setClientName('')
    setClientEmail('')
    setClientPhone('')
    setCategory('')
    setTransactionType('')
    setMaxPriceInr('')
    setMinBedrooms('')
    setSectorLocation('')
    setWebsiteUrl('')
  }

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    setFieldErrors({})
    setSubmitError(null)

    const parsed = propertyAlertFormSchema.safeParse({
      client_name: clientName,
      client_email: clientEmail,
      client_phone: clientPhone,
      category,
      transaction_type: transactionType,
      max_price_inr: maxPriceInr,
      min_bedrooms: minBedrooms,
      sector_location: sectorLocation,
      website_url: websiteUrl,
    })

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0]
        if (typeof key === 'string' && !nextErrors[key]) {
          nextErrors[key] = issue.message
        }
      }
      setFieldErrors(nextErrors)
      return
    }

    setIsSubmitting(true)
    try {
      await submitPropertyAlert(parsed.data)
      setIsSuccess(true)
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to subscribe to alerts right now.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      data-testid="property-match-alert-bar"
      className="mt-6 flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
    >
      <div className="flex items-start gap-3">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-accent-text">
          <Bell className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-sm font-bold text-ink">Get Property Match Alerts</h2>
          <p className="text-xs text-ink-secondary">
            Tell us your sector, budget, and configuration — we email you the moment a matching
            Greater Noida listing goes live.
          </p>
        </div>
      </div>

      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen)
          if (!nextOpen) {
            setFieldErrors({})
            setSubmitError(null)
          }
        }}
      >
        <DialogTrigger asChild>
          <Button
            type="button"
            variant="primary"
            size="md"
            className="shrink-0"
            data-testid="open-alert-dialog-button"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            <span>Create Match Alert</span>
          </Button>
        </DialogTrigger>

        <DialogContent
          title="Get Property Match Alerts"
          description="Receive an email whenever a new Greater Noida listing matches your preferences."
          data-testid="property-alert-dialog"
        >
          {isSuccess ? (
            <div data-testid="alert-success-state" className="space-y-4 py-4 text-center">
              <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-lg font-bold text-ink">Alert Saved!</h3>
                <p className="text-sm text-ink-secondary">
                  We&apos;ll notify <strong>{clientEmail}</strong> as soon as matching properties
                  are published.
                </p>
              </div>
              <div className="flex justify-center pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    resetForm()
                    setOpen(false)
                  }}
                >
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <form
              noValidate
              onSubmit={(e) => {
                void handleSubmit(e)
              }}
              className="space-y-4"
            >
              {/* Hidden honeypot input */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="alert-website-url">Leave empty</label>
                <input
                  id="alert-website-url"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={websiteUrl}
                  onChange={(e) => {
                    setWebsiteUrl(e.target.value)
                  }}
                />
              </div>

              {submitError ? (
                <div
                  role="alert"
                  className="rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger"
                >
                  {submitError}
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="alert-client-name">Full Name *</Label>
                  <Input
                    id="alert-client-name"
                    value={clientName}
                    onChange={(e) => {
                      setClientName(e.target.value)
                    }}
                    placeholder="e.g., Amit Sharma"
                    aria-invalid={Boolean(fieldErrors.client_name)}
                    data-testid="alert-name-input"
                  />
                  {fieldErrors.client_name ? (
                    <p className="text-xs text-danger">{fieldErrors.client_name}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="alert-client-email">Email Address *</Label>
                  <Input
                    id="alert-client-email"
                    type="email"
                    value={clientEmail}
                    onChange={(e) => {
                      setClientEmail(e.target.value)
                    }}
                    placeholder="you@example.com"
                    aria-invalid={Boolean(fieldErrors.client_email)}
                    data-testid="alert-email-input"
                  />
                  {fieldErrors.client_email ? (
                    <p className="text-xs text-danger">{fieldErrors.client_email}</p>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="alert-client-phone">Mobile Number (Optional)</Label>
                  <Input
                    id="alert-client-phone"
                    type="tel"
                    inputMode="numeric"
                    value={clientPhone}
                    onChange={(e) => {
                      setClientPhone(e.target.value)
                    }}
                    placeholder="98XXXXXXXX"
                    aria-invalid={Boolean(fieldErrors.client_phone)}
                  />
                  {fieldErrors.client_phone ? (
                    <p className="text-xs text-danger">{fieldErrors.client_phone}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="alert-sector">Preferred Sector (Optional)</Label>
                  <Input
                    id="alert-sector"
                    value={sectorLocation}
                    onChange={(e) => {
                      setSectorLocation(e.target.value)
                    }}
                    placeholder="e.g., Alpha-1, Beta-1"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="alert-category">Property Category</Label>
                  <Select
                    id="alert-category"
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value as '' | PropertyCategory)
                    }}
                    data-testid="alert-category-select"
                  >
                    <option value="">Any Category</option>
                    {(Object.entries(CATEGORY_LABELS) as [PropertyCategory, string][]).map(
                      ([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ),
                    )}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="alert-transaction">Transaction Type</Label>
                  <Select
                    id="alert-transaction"
                    value={transactionType}
                    onChange={(e) => {
                      setTransactionType(e.target.value as '' | TransactionType)
                    }}
                    data-testid="alert-transaction-select"
                  >
                    <option value="">Any Transaction</option>
                    {(Object.entries(TRANSACTION_LABELS) as [TransactionType, string][]).map(
                      ([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ),
                    )}
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="alert-max-price">Max Budget (INR)</Label>
                  <Input
                    id="alert-max-price"
                    type="number"
                    min={0}
                    step={100000}
                    value={maxPriceInr}
                    onChange={(e) => {
                      setMaxPriceInr(e.target.value)
                    }}
                    placeholder="e.g., 12000000"
                    aria-invalid={Boolean(fieldErrors.max_price_inr)}
                  />
                  {fieldErrors.max_price_inr ? (
                    <p className="text-xs text-danger">{fieldErrors.max_price_inr}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="alert-min-bedrooms">Min Bedrooms (BHK)</Label>
                  <Input
                    id="alert-min-bedrooms"
                    type="number"
                    min={0}
                    max={20}
                    value={minBedrooms}
                    onChange={(e) => {
                      setMinBedrooms(e.target.value)
                    }}
                    placeholder="e.g., 3"
                    aria-invalid={Boolean(fieldErrors.min_bedrooms)}
                  />
                  {fieldErrors.min_bedrooms ? (
                    <p className="text-xs text-danger">{fieldErrors.min_bedrooms}</p>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t border-border-subtle pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setOpen(false)
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={isSubmitting}
                  data-testid="submit-alert-button"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Saving…</span>
                    </>
                  ) : (
                    <span>Save Match Alert</span>
                  )}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
