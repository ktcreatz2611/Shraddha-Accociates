# Shraddha Associates

3D modern, responsive real estate showcase & multi-admin portal for Shraddha Associates (Greater Noida).

Free-tier, no-credit-card infrastructure only.

## Project Structure

```
e:\Projects\Shraddha Associates\
├── src/
│   ├── app/             # Providers, router, error boundary
│   │   ├── App.tsx      # Router shell (routes only)
│   │   ├── ErrorBoundary.tsx
│   │   └── providers.tsx
│   ├── features/        # Feature modules (placeholder for future)
│   ├── lib/             # Utility libraries
│   │   ├── env.ts       # Zod-validated environment
│   │   └── logger.ts    # Global error logging
│   ├── components/ui/   # shadcn/ui components (placeholder)
│   └── styles/          # Global styles
│       └── globals.css
├── e2e/                 # Playwright E2E tests
├── docs/                # Project docs (STATUS.md, specs)
├── .github/workflows/   # CI pipeline
├── package.json
└── vite.config.ts
```

## Stack

- **Hosting**: Cloudflare Pages (Free tier)
- **Frontend**: Vite + React 19 + TypeScript + Tailwind CSS
- **Routing**: React Router v7
- **State**: TanStack Query v5
- **Animations**: framer-motion
- **3D**: Three.js + `@react-three/fiber` + `@react-three/drei`
- **Backend**: Supabase Free Tier
- **Media CDN**: Cloudinary Free Tier
- **Alerts**: Brevo (email) + Telegram Bot + WhatsApp `wa.me`
- **Testing**: Vitest + Testing Library + Playwright + axe-core

## Quick Start

```bash
# Install dependencies
pnpm install

# Start dev server
pnpm dev

# Lint
pnpm lint

# Typecheck
pnpm typecheck

# Run unit tests
pnpm test

# Run local Supabase DB/RLS integration tests (requires Docker + local Supabase running)
pnpm test:db

# Run E2E tests
pnpm test:e2e

# Build production bundle
pnpm build
```

## Local Supabase & Dev Seed Accounts

Start local Supabase (Docker required):

```bash
pnpm dlx supabase start
pnpm dlx supabase db reset
```

`supabase/seed.sql` seeds local-dev-only `super_admin` test accounts (never use in production):

| Partner      | Email                         | Dev Password      |
| ------------ | ----------------------------- | ----------------- |
| Naresh Kumar | `nareshkumareldeco@gmail.com` | `DevPartner!2026` |
| Sanjay Singh | `spsanjaygaur@gmail.com`      | `DevPartner!2026` |
| Rahul Kumar  | `rahuljumar@gmail.com`        | `DevPartner!2026` |

See `docs/RLS-CONVENTIONS.md` for the RLS policy matrix and audit trigger documentation.

## Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_CLOUDINARY_CLOUD_NAME=your-cloud-name

# Edge Function Secrets (Server Only — never prefix with VITE_)
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
BREVO_API_KEY=your-brevo-api-key
TELEGRAM_BOT_TOKEN=your-telegram-bot-token
TELEGRAM_CHAT_ID=your-telegram-chat-id
```

## CI Pipeline

See `.github/workflows/ci.yml`.

## Development

1. Create a feature branch: `feat/step-NN-description`
2. Make changes with tests
3. Run all gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:e2e`
4. Commit with conventional commits
5. Open a pull request

## License

MIT
