# Shraddha Associates — Project Status

## Current Step
**STEP-02 — Design System & 3D Hero** · `feat/step-02-design-system-and-3d-hero` · NOT STARTED

---

## Completed Steps

### STEP-01 — Foundation ✅
Branch: `feat/step-01-foundation` → merged to `main`
Completed: Session 1

#### Gate Results
| Gate | Result |
|------|--------|
| `pnpm lint` | ✅ 0 errors |
| `pnpm typecheck` | ✅ 0 errors |
| `pnpm test` | ✅ 4/4 passed |
| `pnpm build` | ✅ built in ~3.5s |
| `pnpm test:e2e` | ✅ 12/12 passed (Chromium, Firefox, Mobile Chrome) |

#### Decisions
| # | Decision | Rationale |
|---|----------|-----------|
| 1 | Tailwind v4 with `@tailwindcss/vite` plugin | v4 ships Vite integration natively; no PostCSS plugin needed |
| 2 | React Router v7 | Latest stable; supports React 19 |
| 3 | `@react-three/fiber` v9 + `@react-three/drei` v10 | v9 adds React 19 support (released Dec 2024) |
| 4 | framer-motion v12 | v12 adds React 19 support (Jan 2025) |
| 5 | shadcn/ui components deferred to Step 2 | Added per-component via CLI, not bulk installed |
| 6 | `pnpm-workspace.yaml` `allowBuilds` for esbuild | pnpm 12 removed `onlyBuiltDependencies`; replaced with `allowBuilds` |
| 7 | `eslint.config.ts` (flat config) | Required by steering rules; ESLint v9 drops `.eslintrc` |
| 8 | `env.ts` warns on missing vars, `assertEnv()` throws | Defers the fatal error to Supabase client creation (Step 3); scaffold renders without credentials |
| 9 | Playwright `baseURL` and preview `--host` use `127.0.0.1` | Machine has another server on `[::1]:4173`; explicit IPv4 avoids browser-specific DNS divergence |

#### Known Gaps
- Design tokens, dark mode, fonts, and full Tailwind theme arrive in Step 2
- `favicon.svg` referenced in `index.html` but not yet created (Step 2)
- Supabase client not instantiated — `env.ts` validated but client created in Step 3
- No real routes beyond `/` and `*` (404)
- Google Fonts `<link>` preconnect added but href URLs not filled (Step 2)
- `tsconfig.node.json` emits `dist-types/` (required for TS composite references) — add `dist-types/` to `.gitignore` in a later step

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

_Last updated: Step 01 completed — all gates green._
