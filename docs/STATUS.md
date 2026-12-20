# Shraddha Associates — Project Status

## Completed steps

- **Step 01 — Foundation (`feat/step-01-foundation`)**:
  - Tooling & strict TypeScript (`strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `exactOptionalPropertyTypes`, `@/*` -> `src/*`), `.nvmrc` (`22`), `engines` (`node >=20.0.0`, `pnpm >=12.0.0`), `packageManager` (`pnpm@12.29.0`).
  - Tailwind CSS v4 base (`@import 'tailwindcss';`) with minimal CSS reset only.
  - ESLint flat config (`typescript-eslint`, `react-hooks`, `jsx-a11y`, `simple-import-sort`) + Prettier.
  - Vitest + `@testing-library/react` + `jsdom` with `src/test/setup.ts`, plus Playwright Chromium E2E configured against `pnpm preview` of the production build.
  - Directory layout (`src/app`, `src/features`, `src/lib`, `src/components/ui`, `src/styles`) and skeleton router (`/`, `/properties`, `/properties/:slug`, `/contact`, `/admin/login`, `/admin`, `*`) with labelled `<h1>` placeholders and no navigation links.
  - Strict fail-fast Zod env validation (`src/lib/env.ts`), `.env.example`, `.gitignore` rules for `.env*`, global `ErrorBoundary` + `window` `'error'`/`'unhandledrejection'` listeners via `src/lib/logger.ts`, and `.github/workflows/ci.yml`.

## Decisions

| #   | Decision                                                                                                                                                   | Rationale                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Keep `@tanstack/react-query` (`^5.62.0`, MIT) and `framer-motion` (`^12.0.0`, MIT) already installed in `package.json`                                     | Both are part of the `PROJECT.md` / `GEMINI.md` stack and resolve cleanly with React 19 (`react@19.3.1`, no downgrade).             |
| 2   | Add `eslint-plugin-jsx-a11y` (MIT) and `eslint-plugin-simple-import-sort` (MIT) as devDependencies                                                         | Required by Step 1 ESLint flat config (`jsx-a11y` and deterministic import ordering).                                               |
| 3   | Strict fail-fast `parseEnv()` / `getEnv()` in `src/lib/env.ts` + safe dummy `VITE_*` placeholders in `playwright.config.ts` and `.github/workflows/ci.yml` | App fails fast when required `VITE_*` keys are missing/invalid while production preview & CI smoke tests pass without real secrets. |
| 4   | Pin Node `22` in `.nvmrc` and `.github/workflows/ci.yml`; keep `engines.node >=20.0.0`                                                                     | Matches current Node LTS while allowing local Node 26 without engine warnings.                                                      |
| 5   | Keep 6 skeleton routes + `*` 404 with `<h1>` placeholders and no nav links                                                                                 | Enforces "Nothing Mocked in Navigation" until features are built in Steps 2–8.                                                      |

## Known gaps

- Design tokens (Navy/Alabaster/Copper), dark/light mode, typography (`Inter` / `Playfair Display`), `favicon.svg`, public layout, and 3D hero arrive in Step 2.
- `src/features/` and `src/components/ui/` are empty placeholders (`.gitkeep` only).
- Supabase database, RLS, audit triggers, Cloudinary media pipeline, auth, and notification Edge Functions are deferred to Steps 3–8.
- Production `pnpm build` run standalone without `.env.local` or `VITE_*` shell env vars will produce a bundle that throws at runtime on `getEnv()` (by design, fail-fast); `playwright.config.ts` and CI supply dummy placeholder `VITE_*` vars.

## Next step

- **Step 02 — Design System & 3D Hero** (`STEP-02-design-system-and-3d-hero.md`): brand tokens, dark/light mode, public layout & Greater Noida office footer, lazy-loaded interactive 3D apartment tower hero with WebGL fallback and `prefers-reduced-motion` support.
