import { useMemo } from 'react'

import { Badge } from '@/components/ui/badge'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import {
  formatAuditSummary,
  formatExactTimestamp,
  parseAuditDiff,
} from '@/features/admin-dashboard/auditFormat'
import {
  AUDIT_ACTION_LABELS,
  AUDIT_ENTITY_LABELS,
  type AuditLogRow,
} from '@/features/admin-dashboard/types'

interface AuditDiffDrawerProps {
  log: AuditLogRow | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

function formatDiffValue(value: unknown): string {
  if (value === undefined) return '—'
  if (value === null) return 'null'
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    return String(value)
  }
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return '[unserializable value]'
  }
}

export function AuditDiffDrawer({ log, open, onOpenChange }: AuditDiffDrawerProps) {
  const parsed = useMemo(() => (log ? parseAuditDiff(log.diff) : null), [log])

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        title="Audit Change Inspector"
        description="Before and after JSON snapshot for the selected audit log record."
        closeLabel="Close diff inspector"
        className="max-w-2xl overflow-y-auto"
        data-testid="audit-diff-drawer"
      >
        {log && parsed ? (
          <div className="space-y-6 pb-6">
            <div className="space-y-2 rounded-xl border border-border-subtle bg-muted/40 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="accent">{AUDIT_ACTION_LABELS[log.action]}</Badge>
                <Badge variant="outline">
                  {AUDIT_ENTITY_LABELS[log.entity_type] ?? log.entity_type}
                </Badge>
                <Badge variant="gold">{parsed.changedCount} changed field(s)</Badge>
              </div>
              <p className="text-sm font-semibold text-ink">{formatAuditSummary(log)}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
                <span>
                  Actor: <strong className="text-ink">{log.actor_name}</strong> ({log.actor_email})
                </span>
                <span>When: {formatExactTimestamp(log.created_at)} IST</span>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold tracking-wider text-ink-secondary uppercase">
                Field-by-Field Diff
              </h3>
              {parsed.entries.length === 0 ? (
                <p className="rounded-xl border border-border-subtle p-4 text-sm text-ink-secondary">
                  No structured diff payload recorded for this event.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {parsed.entries.map((entry) => (
                    <div
                      key={entry.field}
                      data-testid={entry.changed ? `diff-changed-${entry.field}` : undefined}
                      className={
                        entry.changed
                          ? 'rounded-xl border border-accent-solid/40 bg-[var(--accent-tint)]/35 p-3'
                          : 'rounded-xl border border-border-subtle bg-surface p-3 opacity-80'
                      }
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <code className="font-mono text-xs font-semibold text-ink">
                          {entry.field}
                        </code>
                        {entry.changed ? (
                          <Badge variant="accent">Changed</Badge>
                        ) : (
                          <span className="text-[11px] font-medium text-ink-muted">Unchanged</span>
                        )}
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <div className="rounded-lg border border-border-subtle bg-surface/90 p-2">
                          <p className="mb-1 text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                            Before
                          </p>
                          <pre className="max-h-36 overflow-auto font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-all text-ink-secondary">
                            {formatDiffValue(entry.before)}
                          </pre>
                        </div>
                        <div className="rounded-lg border border-border-subtle bg-surface/90 p-2">
                          <p className="mb-1 text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                            After
                          </p>
                          <pre className="max-h-36 overflow-auto font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-all text-ink">
                            {formatDiffValue(entry.after)}
                          </pre>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
