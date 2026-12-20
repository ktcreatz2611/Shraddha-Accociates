# Shraddha Associates — Project Status

## Completed steps

- **Step 01 — Foundation (`feat/step-01-foundation`)**:
  - Tooling & strict TypeScript (`strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `exactOptionalPropertyTypes`, `@/*` -> `src/*`), `.nvmrc` (`22`), `engines` (`node >=20.0.0`, `pnpm >=12.0.0`), `packageManager` (`pnpm@12.29.0`).
  - Tailwind CSS v4 base (`@import 'tailwindcss';`) with minimal CSS reset only.
  - ESLint flat config (`typescript-eslint`, `react-hooks`, `jsx-a11y`, `simple-import-sort`) + Prettier.
  - Vitest + `@testing-library/react` + `jsdom` with `src/test/setup.ts`, plus Playwright Chromium E2E configured against `pnpm preview` of the production build.
  - Directory layout (`src/app`, `src/features`, `src/lib`, `src/components/ui`, `src/styles`) and skeleton router (`/`, `/properties`, `/properties/:slug`, `/contact`, `/admin/login`, `/admin`, `*`) with labelled `<h1>` placeholders and no navigation links.
  - Strict fail-fast Zod env validation (`src/lib/env.ts`), `.env.example`, `.gitignore` rules for `.env*`, global `ErrorBoundary` + `window` `'error'`/`'unhandledrejection'` listeners via `src/lib/logger.ts`, and `.github/workflows/ci.yml`.

- **Step 02 — Brand Design System & 3D Architectural Hero (`feat/step-02-design-system-and-3d-hero`)**:
  - Brand design tokens in `src/styles/tokens.css` & `src/styles/globals.css` (`#0F1E36` Deep Architectural Navy, `#F8F7F4` Warm Alabaster, `#1E293B` Crisp Slate, `#D96B27` Accent Copper/Terracotta, `#C6A15B` Muted Gold), Google Fonts (`Inter` + `Playfair Display` with `display=swap`), `public/favicon.svg`, and FOUC-free Light/Dark theme persistence (`public/theme-init.js` + `src/lib/theme.tsx` + `src/components/ThemeToggle.tsx`).
  - Accessible UI primitives (`Button`, `Badge`, `Card`, `Sheet` mobile drawer via `@radix-ui/react-dialog` + `@radix-ui/react-slot` + `lucide-react`) with `>= 44px` touch targets.
  - Shared `PublicLayout` (`SiteHeader` + `SiteFooter` with verified MSX Tower-2 Alpha-1 Greater Noida address, all 3 founding partner numbers, and subtle `Partner Login` link to `/admin/login`) wrapping public routes while keeping `/admin/*` isolated.
  - Lazy-loaded interactive 3D architectural tower cutaway (`src/features/hero-3d/TowerCanvas.tsx` via `React.lazy` + `<Suspense>`), isolated into `three-vendor` chunk, with clamped orbit rotation, keyboard-mirrored zone selector & live info panel, `Reset View`, `prefers-reduced-motion` auto-rotate disablement, and static SVG/CSS cutaway fallback on WebGL unavailability or `webglcontextlost`.
  - Homepage sections (`/`) featuring Hero + 3D explorer, Residential/Commercial/Industrial Services Trio, Trust & Process strip, and MSX Tower-2 Office Spotlight with free Google Maps & OpenStreetMap directions links (no hardcoded fake listings).
  - Unit tests (`Hero3D.test.tsx`, `ThemeToggle.test.tsx`) and Playwright E2E (`e2e/home.spec.ts`) covering desktop + `390x844` mobile drawer, theme persistence, zero console/page errors, and zero `axe` WCAG AA violations in both Light and Dark themes.

- **Step 03 — Supabase Schema, Strict RLS & Immutable Audit Triggers (`feat/step-03-database-rls-and-audit-triggers`)**:
  - Local Supabase configuration (`supabase/config.jsonc` via Supabase CLI `3.7.0`) and 3 SQL migrations:
    - `20261221000001_initial_schema.sql`: `admin_profiles`, `properties`, `property_media`, `inquiries`, `property_alerts`, and `admin_audit_logs` (with plain `uuid` `entity_id` for delete durability), indexes, `set_updated_at()` triggers, and advisory-locked `prevent_removing_last_super_admin()` trigger.
    - `20261221000002_rls_and_views.sql`: `SECURITY DEFINER` helpers (`is_active_admin`, `is_super_admin`, `current_admin_profile_id`), `public_partner_contacts` view (`WHERE is_active = true`, `SELECT`-only for `anon, authenticated`), `ENABLE` + `FORCE ROW LEVEL SECURITY` on all 6 tables, and least-privilege RLS policies.
    - `20261221000003_audit_triggers.sql`: `record_admin_audit()` (`SECURITY DEFINER`, `SET search_path = public`) on `properties`, `property_media`, `admin_profiles`, and `inquiries` (skipping anonymous `inquiries` inserts when `auth.uid() IS NULL`), plus `prevent_audit_log_mutation()` immutability trigger on `admin_audit_logs`.
  - Local dev seed (`supabase/seed.sql`) for the 3 founding `super_admin` partners (Naresh Kumar, Sanjay Singh, Rahul Kumar — with GoTrue token columns initialized to `''` and `auth.identities` rows) plus 4 Greater Noida listings (`3` published + `1` draft) and sample media.
  - Installed `@supabase/supabase-js` (`2.120.1`, MIT), generated strict DB types (`src/types/database.ts`), created `src/lib/supabase.ts` (`getSupabaseClient()` wired to `getEnv()`) + unit tests (`src/lib/supabase.test.ts`), documented security conventions in `docs/RLS-CONVENTIONS.md`, and added `pnpm test:db` (`vitest.db.config.ts` + `tests/db/rls-and-audit.test.ts`) verifying all RLS, role, deactivation, last-`super_admin`, and audit-immutability invariants against local Supabase.

## Decisions

| #   | Decision                                                                                                                                                   | Rationale                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Keep `@tanstack/react-query` (`^5.62.0`, MIT) and `framer-motion` (`^12.0.0`, MIT) already installed in `package.json`                                     | Both are part of the `PROJECT.md` / `GEMINI.md` stack and resolve cleanly with React 19 (`react@19.3.1`, no downgrade).             |
| 2   | Add `eslint-plugin-jsx-a11y` (MIT) and `eslint-plugin-simple-import-sort` (MIT) as devDependencies                                                         | Required by Step 1 ESLint flat config (`jsx-a11y` and deterministic import ordering).                                               |
| 3   | Strict fail-fast `parseEnv()` / `getEnv()` in `src/lib/env.ts` + safe dummy `VITE_*` placeholders in `playwright.config.ts` and `.github/workflows/ci.yml` | App fails fast when required `VITE_*` keys are missing/invalid while production preview & CI smoke tests pass without real secrets. |
| 4   | Pin Node `22` in `.nvmrc` and `.github/workflows/ci.yml`; keep `engines.node >=20.0.0`                                                                     | Matches current Node LTS while allowing local Node 26 without engine warnings.                                                      |
| 5   | Install `three` (`0.187.0`, MIT), `@types/three` (MIT), `@react-three/fiber` (`9.8.2`, MIT), and `@react-three/drei` (`10.7.9`, MIT)                       | Matches `PROJECT.md` 3D stack and resolves cleanly against React `19.3.1` with zero peer-dependency conflicts or React downgrades.  |
| 6   | Install `lucide-react` (`1.94.0`, ISC), `@radix-ui/react-dialog` (`1.3.6`, MIT), `@radix-ui/react-slot` (`1.5.4`, MIT), `clsx` (MIT), `tailwind-merge` (MIT) | Provides accessible headless drawer/slot primitives, crisp icons, and deterministic Tailwind v4 class merging.                      |
| 7   | Load `Inter` & `Playfair Display` via Google Fonts (`display=swap`); use static `public/theme-init.js` for pre-paint theme setup                           | Avoids inline scripts/`dangerouslySetInnerHTML`. **Step 9 CSP note:** allow `https://fonts.googleapis.com` (`style-src`) and `https://fonts.gstatic.com` (`font-src`). |
| 8   | Route `vite/preload-helper` into `react-vendor` in `vite.config.ts` and import Three/R3F/Drei exclusively inside `TowerCanvas.tsx`                           | Prevents Rollup from hoisting shared preload helpers into `three-vendor`, keeping `three-vendor` strictly out of `index.html` and the entry bundle. |
| 9   | Derive accessible Copper (`#B84F14` / `#A8460F` light, `#EE9258` dark) and Gold (`#785B1E` light, `#D8B878` dark) semantic tokens from brand `#D96B27` / `#C6A15B` | Pure `#D96B27` with white text yields 3.45:1 contrast; semantic pairings guarantee `>= 4.5:1` WCAG AA contrast in both themes.     |
| 10  | Install `@supabase/supabase-js` (`2.120.1`, MIT) and `@types/node` (`26.6.12`, MIT, dev); use `supabase/config.jsonc` generated by Supabase CLI `3.7.0` | Official Supabase client + Node types for `tests/db/` and config files; Supabase CLI v3.7 defaults to `config.jsonc` with full local stack support. |
| 11  | Keep `pnpm test` offline-safe and run DB/RLS integration tests via `pnpm test:db` (`vitest.db.config.ts`) reading local runtime keys from `supabase status` | Prevents Docker dependency in offline CI unit tests while exercising real Postgres RLS & triggers locally with zero tracked secrets. |
| 12  | Keep `admin_audit_logs.entity_id` as a plain `uuid` (no FK) and expose active partner contacts via `public_partner_contacts` view                           | Audit logs survive entity deletions and `ON DELETE CASCADE` deletes; `anon` never queries `admin_profiles` directly.                |

## Known gaps

- `/properties`, `/properties/:slug`, `/contact`, `/admin/login`, and `/admin` remain styled route placeholders without live Supabase data, forms, or auth until Steps 4–8.
- Admin auth UI, property CRUD UI, Cloudinary media Edge Functions, and notification Edge Functions are deferred to Steps 4–8.
- Production `pnpm build` run standalone without `.env.local` or `VITE_*` shell env vars will produce a bundle that throws at runtime on `getEnv()` (by design, fail-fast); `playwright.config.ts` and CI supply dummy placeholder `VITE_*` vars.
- `three-vendor` (`947.75 kB` minified / `254.24 kB` gzip) exceeds Vite's default 500 kB chunk-size warning threshold, though it is strictly lazy-loaded on demand by `TowerCanvas` and never included in initial entry modulepreload.

## Next step

- **Step 04 — Multi-Admin Auth & Team** (`STEP-04-multi-admin-auth-and-team.md`): Admin login (`/admin/login`), active-admin route guard, admin layout shell, multi-admin creation/invitation, role assignment, and deactivation.
