import { describe, expect, it } from 'vitest'

import {
  buildInquiriesCsv,
  computePartnerBreakdown,
  escapeCsvCell,
  formatAuditSummary,
  parseAuditDiff,
} from '@/features/admin-dashboard/auditFormat'
import type { AuditLogRow, PartnerSummaryProfile } from '@/features/admin-dashboard/types'

function makeLog(overrides: Partial<AuditLogRow>): AuditLogRow {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    actor_user_id: 'aaaa1111-1111-4111-8111-111111111111',
    actor_name: 'Naresh Kumar',
    actor_email: 'nareshkumareldeco@gmail.com',
    action: 'CREATE',
    entity_type: 'properties',
    entity_id: '22222222-2222-4222-8222-222222222222',
    entity_label: 'Alpha-1 3BHK Flat',
    diff: { before: null, after: { title: 'Alpha-1 3BHK Flat' }, changed_fields: ['title'] },
    created_at: '2026-12-28T05:00:00Z',
    ...overrides,
  }
}

describe('auditFormat', () => {
  it('formats human-readable summaries across all 8 audit actions', () => {
    expect(formatAuditSummary(makeLog({ action: 'CREATE', entity_type: 'properties' }))).toBe(
      'Naresh Kumar added property "Alpha-1 3BHK Flat"',
    )
    expect(
      formatAuditSummary(
        makeLog({
          action: 'UPDATE',
          entity_type: 'properties',
          diff: {
            before: { price_inr: 10000000 },
            after: { price_inr: 11500000 },
            changed_fields: ['price_inr'],
          },
        }),
      ),
    ).toBe('Naresh Kumar updated price on "Alpha-1 3BHK Flat"')
    expect(formatAuditSummary(makeLog({ action: 'DELETE', entity_type: 'properties' }))).toBe(
      'Naresh Kumar deleted property "Alpha-1 3BHK Flat"',
    )
    expect(
      formatAuditSummary(
        makeLog({
          actor_name: 'Sanjay Singh',
          action: 'MEDIA_UPLOAD',
          entity_type: 'property_media',
          diff: { before: null, after: { media_type: 'floor_plan' }, changed_fields: ['media_type'] },
        }),
      ),
    ).toBe('Sanjay Singh uploaded floor plan "Alpha-1 3BHK Flat"')
    expect(
      formatAuditSummary(
        makeLog({
          actor_name: 'Sanjay Singh',
          action: 'MEDIA_DELETE',
          entity_type: 'property_media',
          diff: { before: { media_type: 'photo' }, after: null, changed_fields: [] },
        }),
      ),
    ).toBe('Sanjay Singh removed photo "Alpha-1 3BHK Flat"')
    expect(
      formatAuditSummary(
        makeLog({
          action: 'ADMIN_INVITE',
          entity_type: 'admin_profiles',
          entity_label: 'Priya Verma',
          diff: { before: null, after: { role: 'partner_admin' }, changed_fields: ['role'] },
        }),
      ),
    ).toBe('Naresh Kumar invited Priya Verma as partner admin')
    expect(
      formatAuditSummary(
        makeLog({
          action: 'ADMIN_STATUS_CHANGE',
          entity_type: 'admin_profiles',
          entity_label: 'Priya Verma',
          diff: {
            before: { is_active: true },
            after: { is_active: false },
            changed_fields: ['is_active'],
          },
        }),
      ),
    ).toBe('Naresh Kumar deactivated partner account "Priya Verma"')
    expect(
      formatAuditSummary(
        makeLog({
          actor_name: 'Rahul Kumar',
          action: 'INQUIRY_STATUS',
          entity_type: 'inquiries',
          entity_label: 'Amit Sharma',
          diff: {
            before: { status: 'new' },
            after: { status: 'contacted' },
            changed_fields: ['status'],
          },
        }),
      ),
    ).toBe('Rahul Kumar updated inquiry status for "Amit Sharma" (new → contacted)')
  })

  it('parses update diffs with changed fields sorted first', () => {
    const parsed = parseAuditDiff({
      before: { title: 'Old', price_inr: 100, address: 'Same' },
      after: { title: 'New', price_inr: 100, address: 'Same' },
      changed_fields: ['title'],
    })
    expect(parsed.mode).toBe('update')
    expect(parsed.changedCount).toBe(1)
    expect(parsed.entries[0]).toEqual({
      field: 'title',
      before: 'Old',
      after: 'New',
      changed: true,
    })
    expect(parsed.entries[1]?.changed).toBe(false)
  })

  it('excludes System-authored rows from per-partner activity breakdown', () => {
    const partners: PartnerSummaryProfile[] = [
      {
        id: 'p1',
        user_id: 'u1',
        full_name: 'Naresh Kumar',
        email: 'nareshkumareldeco@gmail.com',
        role: 'super_admin',
        is_active: true,
      },
      {
        id: 'p2',
        user_id: 'u2',
        full_name: 'Rahul Kumar',
        email: 'rahuljumar@gmail.com',
        role: 'super_admin',
        is_active: true,
      },
    ]

    const logs: AuditLogRow[] = [
      makeLog({ actor_user_id: 'u1', action: 'CREATE', entity_type: 'properties' }),
      makeLog({ actor_user_id: 'u1', action: 'MEDIA_UPLOAD', entity_type: 'property_media' }),
      makeLog({ actor_user_id: 'u2', action: 'INQUIRY_STATUS', entity_type: 'inquiries' }),
      // System rows from daily-maintenance must be excluded
      makeLog({
        actor_user_id: null,
        actor_name: 'System',
        actor_email: 'system@shraddha.local',
        action: 'INQUIRY_STATUS',
        entity_type: 'inquiries',
      }),
      makeLog({
        actor_user_id: null,
        actor_name: 'System',
        actor_email: 'system@shraddha.local',
        action: 'UPDATE',
        entity_type: 'properties',
      }),
    ]

    const breakdown = computePartnerBreakdown(partners, logs)
    const naresh = breakdown.find((b) => b.userId === 'u1')
    const rahul = breakdown.find((b) => b.userId === 'u2')

    expect(naresh?.propertiesAdded).toBe(1)
    expect(naresh?.photosUploaded).toBe(1)
    expect(naresh?.totalActions).toBe(2)
    expect(rahul?.leadsUpdated).toBe(1)
    expect(rahul?.totalActions).toBe(1)
    expect(breakdown.every((b) => b.email !== 'system@shraddha.local')).toBe(true)
  })

  it('escapes RFC 4180 CSV cells and neutralizes formula injection prefixes', () => {
    expect(escapeCsvCell('=cmd|"/C calc"!A0')).toBe('"\'=cmd|""/C calc""!A0"')
    expect(escapeCsvCell('+917838683434')).toBe("'+917838683434")
    expect(escapeCsvCell('-100')).toBe("'-100")
    expect(escapeCsvCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)")
    expect(escapeCsvCell('\tleading-tab')).toBe("'\tleading-tab")
    expect(escapeCsvCell('\rleading-cr')).toBe('"\'\rleading-cr"')
    expect(escapeCsvCell('Hello, "World"\nLine 2')).toBe('"Hello, ""World""\nLine 2"')
    expect(escapeCsvCell(null)).toBe('')

    const csv = buildInquiriesCsv([
      {
        id: 'inq-1',
        created_at: '2026-12-28T05:00:00Z',
        updated_at: '2026-12-28T05:00:00Z',
        status: 'new',
        inquiry_type: 'callback',
        client_name: '=HYPERLINK("https://evil.test","Click")',
        client_phone: '9876543210',
        client_email: 'buyer@example.com',
        property_id: null,
        preferred_visit_at: null,
        assigned_partner_id: null,
        sla_escalated_at: null,
        message: 'Line 1, "quoted"\nLine 2',
        internal_notes: null,
      },
    ])
    expect(csv).toContain('\r\n')
    expect(csv).toContain('"\'=HYPERLINK(""https://evil.test"",""Click"")"')
    expect(csv).toContain('"Line 1, ""quoted""\nLine 2"')
  })
})
