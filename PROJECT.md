# Shraddha Associates — Master Project Prompt (v1)

## 1. Purpose & Business Identity
Public 3D real estate platform and multi-admin property management portal for **Shraddha Associates**.
- **Core Services:** Sale / Purchase / Rent across **Residential**, **Commercial**, and **Industrial** properties.
- **Office Address:** Office No. 216, 2nd Floor, MSX Tower-2, Alpha-1, Greater Noida.
- **Founding Partners (Initial 3 `super_admin` Accounts):**
  1. **Naresh Kumar** — Phone: `7838683434` — Email: `nareshkumareldeco@gmail.com`
  2. **Sanjay Singh** — Phones: `9899009222`, `9899668626` — Email: `spsanjaygaur@gmail.com`
  3. **Rahul Kumar** — Phone: `7903450833` — Email: `rahuljumar@gmail.com`

## 2. Platforms & Performance Budgets
- Fully responsive web app across Desktop, Tablet, and Mobile (`>= 44px` touch targets, keyboard navigable).
- **Performance Targets:** Warm/FCP < 1.5s, 60 fps scrolling, INP < 200 ms. All Three.js / React Three Fiber 3D scenes must be lazy-loaded (`React.lazy` + `Suspense`) with graceful WebGL fallback cards and full `prefers-reduced-motion` support.

## 3. Non-Negotiables
1. **Free-Tier Infrastructure (No Credit Card Required):**
   - **Hosting:** Cloudflare Pages Free (`*.pages.dev`, optional custom domain later).
   - **Database / Auth / Realtime / Edge Functions:** Supabase Free (500 MB Postgres, 5 GB egress). Keep Supabase strictly for structured data; never store raw high-res property photos inside Supabase Storage.
   - **Property Media CDN:** Cloudinary Free (signed uploads via Edge Function, storing only `public_id` and delivery URL in Postgres).
   - **Client-Side Processing:** Image EXIF/GPS stripping, resizing (`<= 1600px` WebP, target `<= 300 KB`), subtle `Shraddha Associates` watermarking, PDF brochure generation (`jspdf` + `qrcode`), and `.ics` calendar generation run 100% in the browser to avoid server compute costs.
   - **Notifications & Messaging:** Brevo Free (email) + Telegram Bot API (instant 3-partner private group alerts) + WhatsApp `wa.me` pre-filled deep links (free buyer/partner chat).
   - **Resilience Against Free-Tier Limits:** Include a **Free-Tier Health Monitor** (DB usage estimate + media count) and a **One-Click Data Backup Export** (JSON/CSV download) in the Admin Panel, plus a scheduled GitHub Actions workflow for daily SLA/stale-listing checks (which also keeps Supabase active during normal operations).
2. **Security:** Strict CSP headers in production, Zod validation on client & Edge Functions, honeypot + rate-limited public forms, magic-byte/MIME validation on uploads, RLS forced on every table, zero client-exposed secrets.
3. **Multi-Admin Partner Portal:**
   - Authenticated `super_admin` partners can create/invite additional admin accounts, assign roles (`super_admin` or `partner_admin`), edit partner details, or deactivate accounts.
   - All active partners can upload/reorder/delete flat, apartment, and property photos/floor plans/360° panoramas, manage listings, and manage incoming leads and site-visit requests.
4. **Master Activity Dashboard (Visible in Every Admin Panel):**
   - Accessible to all active partners inside `/admin`, showing per-partner activity metrics and a real-time filterable audit feed detailing **which admin did what and when** (additions, edits, deletions, photo uploads/removals, lead updates, admin team changes) with an expandable Before/After JSON diff viewer.
   - Backed strictly by immutable Postgres triggers (`admin_audit_logs`).
5. **Automations:**
   - Automatic round-robin / category-based lead assignment to Naresh, Sanjay, or Rahul with instant Brevo email + Telegram group alerts and automated buyer acknowledgment.
   - Site-visit scheduling with client-side `.ics` calendar invites.
   - Zero-touch client-side photo EXIF stripping, WebP optimization, and brand watermarking before Cloudinary upload.
   - Dynamic client-side branded PDF property brochure generator with QR code and assigned partner contact.
   - Buyer saved-search "Property Match" alerts when matching new properties are published.
   - Daily automated SLA escalation (>2 hr uncontacted inquiries) and stale-listing flagging (>60 days active).

## 4. Database Schema (All Tables Force RLS)
- `admin_profiles`: `id`, `user_id` (unique FK `auth.users`), `full_name`, `email`, `phones` (`text[]`), `role` (`super_admin` | `partner_admin`), `is_active`, `created_by`, `created_at`, `updated_at`
- `properties`: `id`, `slug` (unique), `title`, `transaction_type` (`sale` | `purchase` | `rent`), `category` (`residential` | `commercial` | `industrial`), `status` (`draft` | `available` | `reserved` | `sold` | `rented`), `price_inr`, `area_sqft`, `bedrooms`, `bathrooms`, `floor_number`, `total_floors`, `facing`, `sector_location`, `address`, `amenities` (`text[]`), `description`, `three_d_config` (`jsonb`), `assigned_partner_id` (FK `admin_profiles`), `is_stale_flagged` (`boolean`), `created_by`, `updated_by`, `created_at`, `updated_at`
- `property_media`: `id`, `property_id` (FK `properties` ON DELETE CASCADE), `media_type` (`photo` | `floor_plan` | `panorama_360`), `cloudinary_public_id`, `secure_url`, `caption`, `sort_order`, `is_cover`, `uploaded_by`, `created_at`
- `inquiries`: `id`, `property_id` (nullable FK `properties`), `client_name`, `client_phone`, `client_email`, `inquiry_type` (`callback` | `site_visit` | `brochure` | `general`), `preferred_visit_at`, `message`, `assigned_partner_id` (FK `admin_profiles`), `status` (`new` | `contacted` | `visit_scheduled` | `closed`), `sla_escalated_at`, `internal_notes`, `created_at`, `updated_at`
- `property_alerts`: `id`, `client_name`, `client_email`, `client_phone`, `category`, `transaction_type`, `max_price_inr`, `min_bedrooms`, `sector_location`, `is_active`, `created_at`
- `admin_audit_logs`: `id`, `actor_user_id`, `actor_name`, `actor_email`, `action` (`CREATE` | `UPDATE` | `DELETE` | `MEDIA_UPLOAD` | `MEDIA_DELETE` | `ADMIN_INVITE` | `ADMIN_STATUS_CHANGE` | `INQUIRY_STATUS`), `entity_type`, `entity_id`, `entity_label`, `diff` (`jsonb`), `created_at` — **append-only via DB triggers**

## 5. Build Modules (Execute ONE Step Per Fresh Session)
1. `STEP-01-foundation.md` — Tooling, strict TypeScript, Tailwind base, router skeleton, Zod env, ErrorBoundary, CI, Vitest + Playwright.
2. `STEP-02-design-system-and-3d-hero.md` — Brand tokens (Navy/Alabaster/Copper), dark/light mode, public layout, office footer, lazy-loaded interactive 3D apartment tower hero + WebGL fallback.
3. `STEP-03-database-rls-and-audit-triggers.md` — Supabase migrations, strict RLS policies, immutable Postgres audit triggers, 3-partner seed data, automated DB/RLS security tests.
4. `STEP-04-multi-admin-auth-and-team.md` — Admin login, active-admin route guard, admin layout shell, multi-admin creation/invitation, role assignment, and deactivation.
5. `STEP-05-properties-crud-and-media-pipeline.md` — Admin property CRUD, 3D floor-plate config editor, client-side Canvas EXIF strip/WebP/watermark pipeline, signed Cloudinary upload & delete Edge Functions.
6. `STEP-06-public-3d-explorer-and-calculators.md` — Public `/properties` explorer with URL-synced filters, `/properties/:slug` interactive 3D floor/unit viewer, 360° panorama viewer, gallery lightbox, EMI & rental yield calculators, `wa.me` partner CTA.
7. `STEP-07-inquiries-site-visits-and-inbox.md` — Rate-limited/honeypot inquiry & site-visit booking forms, client-side `.ics` invites, Realtime `/admin/messages` partner inbox with status/reassignment/WhatsApp quick-reply.
8. `STEP-08-master-dashboard-and-automations.md` — Master Activity Dashboard (visible in all admin panels) with live audit timeline & JSON diff inspector, Free-Tier Health Monitor, One-Click JSON/CSV Backup Export, Brevo+Telegram lead routing Edge Function, PDF brochure generator, saved-search alerts, and GitHub Actions daily SLA/stale check.
9. `STEP-09-hardening-and-deployment.md` — CSP & Cloudflare Pages security headers, full `axe` accessibility audit, bundle/performance verification, full E2E security & smoke verification, deployment docs.

## 6. Design Language
- **Palette:** Deep Architectural Navy (`#0F1E36`), Warm Alabaster (`#F8F7F4`), Crisp Slate (`#1E293B`), Accent Copper/Terracotta (`#D96B27` — matching the Shraddha Associates brand mark), Muted Gold (`#C6A15B`).
- Full Light & Dark mode with WCAG AA contrast (`>= 4.5:1`). Every view has designed loading, empty, and error states.

## 7. How the Agent Must Work (Applies to EVERY Step)
- **Pre-Flight:** Verify the previous step is committed and the working tree is clean; branch `feat/step-NN-<name>` from local `main`; run fast gates (`lint`, `typecheck`, `test`) before making changes. Never build on a red baseline.
- **Plan First:** Output a concise plan, list files to create/edit, list any new dependencies (with 1-line justification & license), and wait for user approval.
- **Build & Test Together:** Write unit, DB/RLS (from Step 3), and Playwright E2E tests alongside the code.
- **Evidence Rule:** Never declare a step "done" unless EVERY required gate ran and exited `0` in this session. Paste the final summary lines (pass/fail counts) of every command. Never skip, weaken, or delete tests or `axe` rules to pass.
- **Closing:** Update `docs/STATUS.md` (`Completed steps`, `Decisions`, `Known gaps`, `Next step`), commit on the step branch, fast-forward local `main`, and never push unless asked.
- **Final Report Format:**
  1. Gate Status Line (`ALL GATES GREEN` or `BLOCKED — <reason>`)
  2. What Changed (grouped by file/area)
  3. Commands Run + Tail Output (with test counts)
  4. Decisions & Deviations (including dependency justifications/licenses)
  5. Known Gaps
  6. Questions / Next Step