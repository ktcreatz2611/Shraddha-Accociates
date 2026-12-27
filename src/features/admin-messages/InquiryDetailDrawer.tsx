import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  Save,
  UserCheck,
} from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import type {
  AdminInquiryRow,
  InboxPartnerOption,
  UpdateInquiryInput,
} from '@/features/admin-messages/types'
import {
  INQUIRY_STATUS_LABELS,
  INQUIRY_TYPE_LABELS,
  type InquiryStatus,
} from '@/features/inquiries/types'
import { buildTelHref, buildWhatsAppUrl } from '@/lib/whatsapp'

const STATUS_OPTIONS: readonly InquiryStatus[] = [
  'new',
  'contacted',
  'visit_scheduled',
  'closed',
]

function formatDateTime(iso: string | null): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function getStatusBadgeVariant(status: InquiryStatus): 'accent' | 'gold' | 'default' | 'outline' {
  switch (status) {
    case 'new':
      return 'accent'
    case 'visit_scheduled':
      return 'gold'
    case 'contacted':
      return 'default'
    case 'closed':
      return 'outline'
  }
}

interface InquiryDetailDrawerProps {
  inquiry: AdminInquiryRow | null
  partners: readonly InboxPartnerOption[]
  actorName: string
  isSaving: boolean
  saveError: string | null
  saveSuccess: boolean
  onClose: () => void
  onSave: (input: UpdateInquiryInput) => Promise<void>
}

/**
 * Accessible Radix slide-over drawer displaying full buyer inquiry details,
 * quick Call & WhatsApp reply actions, status/reassignment controls, and internal notes.
 */
export function InquiryDetailDrawer({
  inquiry,
  partners,
  actorName,
  isSaving,
  saveError,
  saveSuccess,
  onClose,
  onSave,
}: InquiryDetailDrawerProps) {
  const uid = useId()
  const [status, setStatus] = useState<InquiryStatus>('new')
  const [assignedPartnerId, setAssignedPartnerId] = useState<string>('')
  const [internalNotes, setInternalNotes] = useState<string>('')

  useEffect(() => {
    if (!inquiry) return
    setStatus(inquiry.status)
    setAssignedPartnerId(inquiry.assigned_partner_id ?? '')
    setInternalNotes(inquiry.internal_notes ?? '')
  }, [inquiry])

  const activePartners = partners.filter((p) => p.is_active)
  const currentAssignedInactive =
    inquiry?.assigned_partner_id &&
    !activePartners.some((p) => p.id === inquiry.assigned_partner_id)
      ? partners.find((p) => p.id === inquiry.assigned_partner_id) ?? null
      : null

  const telHref = inquiry ? buildTelHref(inquiry.client_phone) : null
  const waHref = inquiry
    ? buildWhatsAppUrl(
        inquiry.client_phone,
        [
          `Hello ${inquiry.client_name},`,
          `this is ${actorName} from Shraddha Associates (MSX Tower-2, Alpha-1, Greater Noida).`,
          inquiry.property_title
            ? `Thank you for your ${INQUIRY_TYPE_LABELS[inquiry.inquiry_type].toLowerCase()} inquiry regarding "${inquiry.property_title}".`
            : `Thank you for reaching out regarding your ${INQUIRY_TYPE_LABELS[inquiry.inquiry_type].toLowerCase()} request.`,
          inquiry.preferred_visit_at
            ? `Confirming your preferred visit slot: ${formatDateTime(inquiry.preferred_visit_at)}.`
            : 'How can I assist you today?',
        ].join(' '),
      )
    : null

  const isDirty = inquiry
    ? status !== inquiry.status ||
      (assignedPartnerId || null) !== inquiry.assigned_partner_id ||
      internalNotes.trim() !== (inquiry.internal_notes ?? '').trim()
    : false

  return (
    <Sheet
      open={inquiry !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <SheetContent
        title={inquiry ? inquiry.client_name : 'Inquiry Details'}
        description="View buyer inquiry details, update status, reassign partner, and save internal notes."
        closeLabel="Close inquiry details"
        data-testid="inquiry-detail-drawer"
        className="w-full max-w-lg overflow-y-auto"
      >
        {inquiry ? (
          <div className="space-y-6 pb-4">
            {/* Badges & Submitted Timestamp */}
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={getStatusBadgeVariant(inquiry.status)}>
                {INQUIRY_STATUS_LABELS[inquiry.status]}
              </Badge>
              <Badge variant="outline">{INQUIRY_TYPE_LABELS[inquiry.inquiry_type]}</Badge>
              <span className="ml-auto text-xs text-ink-secondary">
                {formatDateTime(inquiry.created_at)}
              </span>
            </div>

            {/* Quick Contact Actions */}
            <div className="grid grid-cols-2 gap-2.5">
              {telHref ? (
                <Button asChild variant="outline" className="w-full">
                  <a href={telHref} data-testid="drawer-call-link">
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    <span>Call {inquiry.client_phone}</span>
                  </a>
                </Button>
              ) : null}
              {waHref ? (
                <Button
                  asChild
                  className="w-full bg-[#115E3F] text-white hover:bg-[#0D4A31] dark:bg-[#2F9E6E] dark:text-[#071A12] dark:hover:bg-[#3FB581]"
                >
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="drawer-whatsapp-reply-link"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    <span>WhatsApp Reply</span>
                  </a>
                </Button>
              ) : null}
            </div>

            {/* Buyer Contact & Request Details */}
            <dl className="space-y-3 rounded-2xl border border-border-subtle bg-muted/40 p-4 text-sm">
              <div className="flex items-start justify-between gap-3">
                <dt className="text-ink-secondary">Phone</dt>
                <dd className="font-mono font-semibold text-ink">{inquiry.client_phone}</dd>
              </div>
              {inquiry.client_email ? (
                <div className="flex items-start justify-between gap-3">
                  <dt className="flex items-center gap-1.5 text-ink-secondary">
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Email</span>
                  </dt>
                  <dd className="break-all font-medium text-ink">
                    <a
                      href={`mailto:${inquiry.client_email}`}
                      className="text-accent-text underline-offset-4 hover:underline"
                    >
                      {inquiry.client_email}
                    </a>
                  </dd>
                </div>
              ) : null}
              {inquiry.preferred_visit_at ? (
                <div className="flex items-start justify-between gap-3">
                  <dt className="flex items-center gap-1.5 text-ink-secondary">
                    <CalendarCheck className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
                    <span>Preferred Visit</span>
                  </dt>
                  <dd className="text-right font-semibold text-ink">
                    {formatDateTime(inquiry.preferred_visit_at)}
                  </dd>
                </div>
              ) : null}
              <div className="flex items-start justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-ink-secondary">
                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Assigned Partner</span>
                </dt>
                <dd className="font-medium text-ink">
                  {inquiry.assigned_partner_name ?? 'Unassigned'}
                </dd>
              </div>
              {inquiry.property_title && inquiry.property_slug ? (
                <div className="border-t border-border-subtle pt-3">
                  <dt className="text-xs font-semibold tracking-wider text-ink-secondary uppercase">
                    Linked Property
                  </dt>
                  <dd className="mt-1">
                    <Link
                      to={`/properties/${encodeURIComponent(inquiry.property_slug)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-accent-text underline-offset-4 hover:underline"
                    >
                      <span>{inquiry.property_title}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </Link>
                  </dd>
                </div>
              ) : null}
              {inquiry.message ? (
                <div className="border-t border-border-subtle pt-3">
                  <dt className="text-xs font-semibold tracking-wider text-ink-secondary uppercase">
                    Buyer Message
                  </dt>
                  <dd className="mt-1.5 leading-relaxed whitespace-pre-line text-ink">
                    {inquiry.message}
                  </dd>
                </div>
              ) : null}
            </dl>

            {/* Partner Actions Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void onSave({
                  id: inquiry.id,
                  status,
                  assigned_partner_id: assignedPartnerId || null,
                  internal_notes: internalNotes,
                })
              }}
              className="space-y-4 border-t border-border-subtle pt-5"
            >
              <div className="space-y-1.5">
                <Label htmlFor={`${uid}-status`}>Lead Status</Label>
                <Select
                  id={`${uid}-status`}
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value as InquiryStatus)
                  }}
                  data-testid="drawer-status-select"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {INQUIRY_STATUS_LABELS[opt]}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor={`${uid}-partner`}>Assigned Partner</Label>
                <Select
                  id={`${uid}-partner`}
                  value={assignedPartnerId}
                  onChange={(e) => {
                    setAssignedPartnerId(e.target.value)
                  }}
                  data-testid="drawer-partner-select"
                >
                  <option value="">Unassigned</option>
                  {activePartners.map((partner) => (
                    <option key={partner.id} value={partner.id}>
                      {partner.full_name}
                    </option>
                  ))}
                  {currentAssignedInactive ? (
                    <option value={currentAssignedInactive.id}>
                      {currentAssignedInactive.full_name} (Inactive)
                    </option>
                  ) : null}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor={`${uid}-notes`}>Internal Partner Notes</Label>
                <Textarea
                  id={`${uid}-notes`}
                  rows={4}
                  value={internalNotes}
                  onChange={(e) => {
                    setInternalNotes(e.target.value)
                  }}
                  placeholder="Call outcome, budget confirmation, site-visit feedback, next follow-up…"
                  data-testid="drawer-notes-textarea"
                />
                <p className="text-xs text-ink-secondary">
                  Visible only to active partners. Every save is recorded in the immutable audit
                  log.
                </p>
              </div>

              {saveError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm text-danger"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{saveError}</span>
                </div>
              ) : null}

              {saveSuccess ? (
                <div
                  role="status"
                  data-testid="drawer-save-success"
                  className="flex items-center gap-2 rounded-xl border border-[#115E3F]/30 bg-[#115E3F]/10 p-3 text-sm font-medium text-[#115E3F] dark:border-[#63D6A4]/30 dark:bg-[#63D6A4]/15 dark:text-[#63D6A4]"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Updates saved and logged to audit trail.</span>
                </div>
              ) : null}

              <Button
                type="submit"
                size="lg"
                disabled={isSaving || !isDirty}
                data-testid="drawer-save-button"
                className="w-full"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Saving…</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" aria-hidden="true" />
                    <span>Save Updates</span>
                  </>
                )}
              </Button>
            </form>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
