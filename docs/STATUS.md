# Shraddha Associates — Project Status

## Current Step
**STEP-01 — Foundation** · `feat/step-01-foundation-v2` · IN PROGRESS

---

## Completed Steps
_None yet._

---

## Step 01 — Foundation

### Decisions
| # | Decision | Rationale |
|---|----------|-----------|
| 1 | Structured `src/app`, `src/features`, `src/lib`, `src/components/ui`, `src/styles` | Clear separation of concerns per Project spec |
| 2 | `logger.ts` with global `window` error/unhandledrejection handlers | Centralised error routing for debugging |
| 3 | `assertEnv()` throws only when Supabase/Cloudinary client created (Step 3) | Scaffold renders in dev/test without credentials |
| 4 | HTML title `"Shraddha Associates \| Residential, Commercial & Industrial Real Estate"` | Matches Project spec exactly |
| 5 | 6 router routes with placeholder `<h1>` only | "Nothing Mocked in Navigation" — real routes only after their step |
| 6 | `pnpm@12.29.0` pinned in `packageManager` | Matches installed version; avoids version drift |
| 7 | `engines.node >=20.0.0`, `engines.pnpm >=12.0.0` | Aligns with current LTS |
| 8 | No Three.js/R3F, Supabase client, UI components in Step 1 | "Do NOT add: ... any unlisted dependency" per Step 1 spec |

### Known Gaps
- Design tokens, dark mode, fonts, and full Tailwind theme arrive in Step 2
- `favicon.svg` placeholder referenced in `index.html` but not yet created (Step 2)
- Supabase and Cloudinary client not instantiated — `assertEnv()` throws at Step 3
- No real navigation links yet — appear only after their respective features are built
- Google Fonts `<link>` tags preconnected but `href` URLs not filled (Step 2)

### Gate Results
_Pending — gates run after `pnpm install` completes._

---

## Upcoming Steps
| Step | Name | Status |
|------|------|--------|
| 02 | Design System & 3D Hero | Pending |
| 03 | Database, RLS & Audit Triggers | Pending |
| 04 | Multi-Admin Auth & Team | Pending |
| 05 | Properties CRUD & Media Pipeline | Pending |
| 06 | Public 3D Explorer & Calculators | Pending |
| 07 | Inquiries, Site Visits & Inbox | Pending |
| 08 | Master Dashboard & Automations | Pending |
| 09 | Hardening & Deployment | Pending |

---

## Infrastructure Accounts Required
| Service | Account | Status |
|---------|---------|--------|
| Cloudflare Pages | Free — no card | Not yet created |
| Supabase | Free — no card | Not yet created |
| Cloudinary | Free — no card | Not yet created |
| Brevo | Free — no card | Not yet created |
| Telegram Bot | Free | Not yet created |

---

_Last updated: Step 01 foundation scaffold in progress._
