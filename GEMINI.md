# Shraddha Associates — Agent Steering Rules

3D modern, responsive real estate showcase & multi-admin portal for Shraddha Associates (Greater Noida).
Free-tier, no-credit-card infrastructure only.
At the start of every task, read `PROJECT.md` and `docs/STATUS.md`. Work on **exactly one step at a time**.

## Stack (do not substitute without asking)
- Hosting: Cloudflare Pages (Free tier; commercial use allowed, unlimited static bandwidth)
- Frontend: Vite + React 19 + TypeScript (strict) + Tailwind CSS + Radix/shadcn + TanStack Query + React Router
- 3D & Motion: Three.js + `@react-three/fiber` + `@react-three/drei` + `framer-motion` (WebGL fallback + reduced-motion)
- Backend & Auth: Supabase Free Tier (Postgres 500 MB, Auth, Realtime, Edge Functions)
- Media CDN: Cloudinary Free Tier (signed direct uploads via Supabase Edge Functions)
- Alerts & Messaging: Brevo Free Tier (email) + Telegram Bot API (partner alerts) + WhatsApp `wa.me` deep links
- Client-Side Generators: HTML5 Canvas (EXIF strip + WebP + watermark), `jspdf` + `qrcode` (PDF brochures), pure TS (`.ics`)
- Testing & Quality: Vitest + Testing Library, Playwright (E2E) + `@axe-core/playwright`, ESLint (flat config), Prettier, `pnpm`

If any dependency fails to support React 19, stop and report it. Never downgrade React silently.

## Hard Rules
- **Zero-Paid / No-Card Policy:** Never add paid APIs, trial-only services, or credit-card-required tiers (no Twilio, no paid WhatsApp Business API, no paid map tiles, no Vercel Pro). All external services must run permanently on free, no-card plans.
- **RLS Everywhere:** Row-Level Security enabled and forced on EVERY Postgres table, deny by default. Only active users in `admin_profiles` (`is_active = true`) may mutate listings, media, inquiries, or admin accounts. Deactivated admins lose write access immediately at the DB policy level.
- **Immutable Audit Logs:** `admin_audit_logs` rows must be written automatically by Postgres `SECURITY DEFINER` triggers, never solely by client calls. Deny `UPDATE` and `DELETE` on `admin_audit_logs` for all roles, including `super_admin`.
- **Secrets & Input Safety:** Never read, print, or commit `.env*` files. Commit `.env.example` with placeholders only. Never expose `SUPABASE_SERVICE_ROLE_KEY`, `CLOUDINARY_API_SECRET`, `BREVO_API_KEY`, or `TELEGRAM_BOT_TOKEN` in client code or `VITE_*` variables. Validate all external/form/API input with `zod`. No `dangerouslySetInnerHTML`. No empty `catch` blocks.
- **Nothing Mocked in Navigation:** If a route or button isn't real and tested, it isn't linked in navigation.
- **Dependencies:** Every new dependency requires a one-line justification + license check (MIT/Apache/BSD/ISC/OFL preferred).
- **Plan Before Coding:** Write a concise plan, list every file you will create or touch, flag risks/choices, and wait for user approval.
- **Evidence-Only Completion:** Every feature ships with tests. You are forbidden from writing "done", "ready", or "complete" unless `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:e2e` (plus DB/RLS tests from Step 3 onward) all exit `0` in this session and you paste the tail of each command's output. Never skip, weaken, or delete tests to get green.
- **Git & Terminal Discipline:** Small commits on `feat/step-NN-<name>`. Never force-push. Never push unless asked. Ask before destructive commands (`rm -rf` outside repo, `DROP/TRUNCATE`, `git reset --hard`). Use only local/dev Supabase, never production data.