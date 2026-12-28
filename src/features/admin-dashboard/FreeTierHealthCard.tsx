import { AlertTriangle, Database, Download, FileSpreadsheet, HardDrive, Image } from 'lucide-react'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  buildFullBackupJson,
  exportInquiriesCsvContent,
  triggerBrowserDownload,
} from '@/features/admin-dashboard/api'
import type { FreeTierHealthStats } from '@/features/admin-dashboard/types'
import { cn } from '@/lib/cn'

const SUPABASE_FREE_CAP_MB = 500
const BYTES_PER_MB = 1024 * 1024

interface FreeTierHealthCardProps {
  health: FreeTierHealthStats | undefined
  isLoading: boolean
  isError: boolean
  errorMessage?: string | undefined
  onRetry: () => void
}

export function FreeTierHealthCard({
  health,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}: FreeTierHealthCardProps) {
  const [exportingJson, setExportingJson] = useState(false)
  const [exportingCsv, setExportingCsv] = useState(false)
  const [exportNotice, setExportNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(
    null,
  )

  const usedMb = health ? health.dbSizeBytes / BYTES_PER_MB : 0
  const percentUsed = Math.min(100, (usedMb / SUPABASE_FREE_CAP_MB) * 100)
  const warningLevel: 'normal' | 'warning' | 'critical' =
    percentUsed >= 90 ? 'critical' : percentUsed >= 70 ? 'warning' : 'normal'

  const handleDownloadJson = async () => {
    setExportingJson(true)
    setExportNotice(null)
    try {
      const json = await buildFullBackupJson()
      const stamp = new Date().toISOString().replace(/[:.]/g, '-')
      triggerBrowserDownload(json, `shraddha-backup-${stamp}.json`, 'application/json')
      setExportNotice({ kind: 'ok', text: 'Full JSON backup snapshot downloaded.' })
    } catch (err: unknown) {
      setExportNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Could not export JSON backup.',
      })
    } finally {
      setExportingJson(false)
    }
  }

  const handleExportCsv = async () => {
    setExportingCsv(true)
    setExportNotice(null)
    try {
      const csv = await exportInquiriesCsvContent()
      const stamp = new Date().toISOString().slice(0, 10)
      triggerBrowserDownload(csv, `shraddha-inquiries-${stamp}.csv`, 'text/csv;charset=utf-8')
      setExportNotice({ kind: 'ok', text: 'Inquiries CSV exported with formula-injection escaping.' })
    } catch (err: unknown) {
      setExportNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Could not export inquiries CSV.',
      })
    } finally {
      setExportingCsv(false)
    }
  }

  return (
    <Card data-testid="free-tier-health-card">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <HardDrive className="h-5 w-5 text-accent-text" aria-hidden="true" />
          <CardTitle>Free-Tier Health &amp; Backups</CardTitle>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={exportingJson}
            onClick={() => {
              void handleDownloadJson()
            }}
            data-testid="download-backup-json-button"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{exportingJson ? 'Exporting…' : 'Download Full Backup (JSON)'}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="md"
            disabled={exportingCsv}
            onClick={() => {
              void handleExportCsv()
            }}
            data-testid="export-inquiries-csv-button"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            <span>{exportingCsv ? 'Exporting…' : 'Export Inquiries (CSV)'}</span>
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {exportNotice ? (
          <div
            role={exportNotice.kind === 'error' ? 'alert' : 'status'}
            className={cn(
              'rounded-xl border px-3.5 py-2.5 text-sm font-medium',
              exportNotice.kind === 'error'
                ? 'border-danger/40 bg-danger/10 text-danger'
                : 'border-emerald-500/40 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200',
            )}
          >
            {exportNotice.text}
          </div>
        ) : null}

        {isLoading ? (
          <div className="space-y-3" aria-live="polite">
            <div className="h-5 w-48 animate-pulse rounded bg-muted" />
            <div className="h-4 w-full animate-pulse rounded-full bg-muted" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[1, 2, 3, 4, 5, 6].map((idx) => (
                <div key={idx} className="h-16 animate-pulse rounded-xl bg-muted/70" />
              ))}
            </div>
          </div>
        ) : isError || !health ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/5 p-4 text-sm">
            <span className="text-danger">
              {errorMessage ?? 'Could not load database health metrics.'}
            </span>
            <Button type="button" variant="outline" size="md" onClick={onRetry}>
              Retry
            </Button>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="inline-flex items-center gap-2 font-semibold text-ink">
                  <Database className="h-4 w-4 text-accent-text" aria-hidden="true" />
                  Postgres Storage Usage
                </span>
                <div className="flex items-center gap-2">
                  <span data-testid="health-db-usage" className="font-mono font-semibold text-ink">
                    {usedMb.toFixed(2)} MB / {String(SUPABASE_FREE_CAP_MB)} MB
                  </span>
                  {warningLevel === 'critical' ? (
                    <Badge variant="outline" className="border-danger text-danger">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      &gt;= 90%
                    </Badge>
                  ) : warningLevel === 'warning' ? (
                    <Badge variant="gold">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      &gt;= 70%
                    </Badge>
                  ) : (
                    <Badge variant="accent">Healthy</Badge>
                  )}
                </div>
              </div>

              <div
                role="progressbar"
                aria-label="Supabase Postgres free-tier storage usage"
                aria-valuemin={0}
                aria-valuemax={SUPABASE_FREE_CAP_MB}
                aria-valuenow={Number(usedMb.toFixed(2))}
                className="h-3 w-full overflow-hidden rounded-full bg-muted"
              >
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-300',
                    warningLevel === 'critical'
                      ? 'bg-danger'
                      : warningLevel === 'warning'
                        ? 'bg-amber-500'
                        : 'bg-[#D96B27]',
                  )}
                  style={{ width: `${String(Math.max(2, percentUsed))}%` }}
                />
              </div>

              <p className="flex items-center gap-1.5 text-xs text-ink-secondary">
                <Image className="h-3.5 w-3.5 text-gold-text" aria-hidden="true" />
                <span>
                  <strong className="text-ink">{health.propertyMediaCount}</strong> Cloudinary media
                  assets tracked externally (raw photos never consume Postgres storage).
                </span>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: 'Properties', value: health.propertiesCount },
                { label: 'Media Assets', value: health.propertyMediaCount },
                { label: 'Inquiries', value: health.inquiriesCount },
                { label: 'Saved Alerts', value: health.propertyAlertsCount },
                { label: 'Admins', value: health.adminProfilesCount },
                { label: 'Audit Logs', value: health.adminAuditLogsCount },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-border-subtle bg-muted/35 p-3 text-center"
                >
                  <p className="text-xs font-medium text-ink-secondary">{stat.label}</p>
                  <p className="mt-1 font-display text-2xl font-bold text-ink">{stat.value}</p>
                </div>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
