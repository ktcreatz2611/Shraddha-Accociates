# Shraddha Associates — RLS, Security & Audit Conventions

This document defines the PostgreSQL security model, helper functions, Row-Level Security (RLS) matrix, and immutable audit triggers enforced in `supabase/migrations/`.

## 1. Core Security Invariants

1. **RLS Enabled & Forced Everywhere**: Every table in `public` has both `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`. Access is denied by default unless a permissive policy explicitly grants it.
2. **Active Admin Gate**: Only authenticated users whose `public.admin_profiles` row has `is_active = true` can mutate listings, media, or inquiries, or read private CRM/audit data. Deactivated admins lose access immediately at the database policy layer.
3. **Last `super_admin` Protection**: A `BEFORE UPDATE OR DELETE` trigger (`prevent_removing_last_super_admin()`) serialized with `pg_advisory_xact_lock` prevents deleting, deactivating (`is_active = false`), or demoting (`role <> 'super_admin'`) the last remaining active `super_admin`.
4. **Public Contact Isolation**: Anonymous visitors (`anon`) never have `SELECT` access on `public.admin_profiles`. Public partner contact cards read exclusively from `public.public_partner_contacts`, which filters `WHERE is_active = true` and exposes only `(id, full_name, phones, email)` with `SELECT`-only grants.
5. **Immutable Append-Only Audit Logs**: `public.admin_audit_logs` revokes `INSERT`, `UPDATE`, `DELETE`, and `TRUNCATE` from `anon` and `authenticated`, has no write RLS policies, and has a `BEFORE UPDATE OR DELETE` trigger (`prevent_audit_log_mutation()`) that raises an exception. All audit entries are written exclusively by the `SECURITY DEFINER` trigger `public.record_admin_audit()`.
6. **Audit Durability**: `admin_audit_logs.entity_id` is a plain `uuid` without a foreign key constraint so audit history survives entity deletions and `ON DELETE CASCADE` deletes (e.g., deleting a property cascades to `property_media` while preserving both `MEDIA_DELETE` and `DELETE` audit rows).

## 2. Helper Functions (`SECURITY DEFINER`, `SET search_path = public`)

| Function | Return | Purpose |
| --- | --- | --- |
| `public.is_active_admin()` | `boolean` | True when `auth.uid()` maps to an `admin_profiles` row with `is_active = true`. |
| `public.is_super_admin()` | `boolean` | True when `auth.uid()` maps to an active `super_admin` profile. |
| `public.current_admin_profile_id()` | `uuid` | Returns the active `admin_profiles.id` for `auth.uid()`, or `NULL`. |

Execution of all three helper functions is revoked from `PUBLIC` and granted only to `authenticated`.

## 3. Policy Matrix

| Table / View | `anon` | `authenticated` (non-admin / deactivated) | Active `partner_admin` | Active `super_admin` |
| --- | --- | --- | --- | --- |
| `public_partner_contacts` (view) | `SELECT` (`is_active = true` only) | `SELECT` (`is_active = true` only) | `SELECT` | `SELECT` |
| `admin_profiles` | None | None | `SELECT` | `SELECT`, `INSERT`, `UPDATE` (last `super_admin` protected) |
| `properties` | `SELECT` where `status <> 'draft'` | `SELECT` where `status <> 'draft'` | `SELECT`, `INSERT`, `UPDATE`, `DELETE` | `SELECT`, `INSERT`, `UPDATE`, `DELETE` |
| `property_media` | `SELECT` where parent property `status <> 'draft'` | `SELECT` where parent property `status <> 'draft'` | `SELECT`, `INSERT`, `UPDATE`, `DELETE` | `SELECT`, `INSERT`, `UPDATE`, `DELETE` |
| `inquiries` | `INSERT` (`status = 'new'`, `sla_escalated_at IS NULL`, `internal_notes IS NULL`) | `INSERT` (public constraints only) | `SELECT`, `INSERT`, `UPDATE`, `DELETE` | `SELECT`, `INSERT`, `UPDATE`, `DELETE` |
| `property_alerts` | `INSERT` (`is_active = true`) | `INSERT` (`is_active = true`) | `SELECT`, `INSERT`, `UPDATE`, `DELETE` | `SELECT`, `INSERT`, `UPDATE`, `DELETE` |
| `admin_audit_logs` | None | None | `SELECT` only | `SELECT` only |

## 4. Audit Trigger Action Mapping (`public.record_admin_audit()`)

Attached `AFTER INSERT OR UPDATE OR DELETE` on `properties`, `property_media`, `admin_profiles`, and `inquiries`:

- `inquiries` (`INSERT` with `auth.uid() IS NULL`): **Skipped** (anonymous public lead submissions are not admin actions).
- `inquiries` (`UPDATE`): `INQUIRY_STATUS`
- `inquiries` (`DELETE`): `DELETE`
- `properties` (`INSERT` / `UPDATE` / `DELETE`): `CREATE` / `UPDATE` / `DELETE`
- `property_media` (`INSERT` / `DELETE` / `UPDATE`): `MEDIA_UPLOAD` / `MEDIA_DELETE` / `UPDATE`
- `admin_profiles` (`INSERT`): `ADMIN_INVITE`
- `admin_profiles` (`UPDATE` changing `is_active` or `role`): `ADMIN_STATUS_CHANGE`
- `admin_profiles` (`UPDATE` other fields / `DELETE`): `UPDATE` / `DELETE`

Every row stores `diff = { "before": <row|null>, "after": <row|null>, "changed_fields": [<keys>] }` and a human-readable `entity_label`.
