# Shraddha Associates — Zero-Cost Production Deployment Runbook

This runbook launches the Shraddha Associates platform on **permanently free, no-credit-card infrastructure** using:

- **Cloudflare Pages Free** — Static SPA hosting (`*.pages.dev`, optional custom domain later)
- **Supabase Free** — Postgres database (500 MB), Auth, Realtime, and 6 Edge Functions
- **Cloudinary Free** — Property photo, floor-plan, and 360° panorama CDN (signed uploads)
- **Brevo Free** — Transactional email alerts (300 emails/day free tier)
- **Telegram Bot API** — Instant 3-partner private group lead notifications
- **GitHub Actions Free** — CI pipeline + daily SLA/stale-listing maintenance cron

> **Hard Policy:** Never enable paid add-ons or store credit cards. Keep all property media in Cloudinary (never Supabase Storage) and never commit `.env*` files.

---

## 1. Create Free Accounts (No Credit Card Required)

### 1.1 Supabase Free
1. Sign up at [supabase.com](https://supabase.com/) and create a new project named `shraddha-associates-prod` (choose **South Asia / Mumbai `ap-south-1`** for lowest latency in Greater Noida).
2. Save your generated Postgres password in a password manager.
3. From **Project Settings → API**, copy:
   - **Project URL** (`https://<project-ref>.supabase.co`)
   - **Anon / Publishable Key** (`VITE_SUPABASE_ANON_KEY`)
4. From **Project Settings → General**, copy your **Project Reference ID** (`<project-ref>`).
5. **Important Security Setting:** In **Authentication → Sign In / Providers → Email**, turn **OFF** *"Allow new users to sign up"* (`enable_signup = false`). Partner accounts are created strictly by an authenticated `super_admin` via the `manage-admin` Edge Function.
6. Set **Authentication → URL Configuration**:
   - **Site URL:** `https://<your-project>.pages.dev` (update when adding a custom domain)
   - **Redirect URLs:** `https://<your-project>.pages.dev/**`

### 1.2 Cloudinary Free
1. Sign up at [cloudinary.com](https://cloudinary.com/) (Free plan, no card).
2. From the Dashboard, copy:
   - **Cloud Name** (`CLOUDINARY_CLOUD_NAME` and `VITE_CLOUDINARY_CLOUD_NAME`)
   - **API Key** (`CLOUDINARY_API_KEY`)
   - **API Secret** (`CLOUDINARY_API_SECRET` — Edge Function secret only, never put in `VITE_*`)

### 1.3 Cloudflare Pages Free
1. Sign up at [dash.cloudflare.com](https://dash.cloudflare.com/) (Free plan, commercial use allowed, unlimited static bandwidth).
2. Keep this tab ready — you will connect your GitHub repository in Section 5.

### 1.4 Brevo Free
1. Sign up at [brevo.com](https://www.brevo.com/) (Free plan, 300 emails/day, no card).
2. Go to **Senders, Domains & Dedicated IPs → Senders** and verify a sender email address (e.g., your business or partner email) for `BREVO_SENDER_EMAIL`.
3. Go to **SMTP & API → API Keys** and create a new API key (`BREVO_API_KEY`).

### 1.5 Telegram BotFather + 3-Partner Private Alert Group
1. Open Telegram, message **@BotFather**, run `/newbot`, name it e.g. `Shraddha Associates Alerts`, and copy the **Bot Token** (`TELEGRAM_BOT_TOKEN`).
2. Create a **private Telegram group** containing the 3 founding partners (Naresh Kumar, Sanjay Singh, Rahul Kumar) and add your new bot to the group.
3. Send a test message (e.g. `hello`) inside the group.
4. Open `https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/getUpdates` in your browser, locate `"chat":{"id": -100...}`, and copy that negative numeric chat ID (`TELEGRAM_CHAT_ID`).
   *(Alternatively, grant the bot privacy disabled via `/setprivacy` → Disable if you need it to see messages without `@mention`.)*

---

## 2. Link Production Supabase, Push Migrations & Deploy Edge Functions

Install or invoke the Supabase CLI from the repository root (locally `pnpm dlx supabase`):

```powershell
# 1. Authenticate with your Supabase account
pnpm dlx supabase login

# 2. Link to your production project (replace <project-ref>)
pnpm dlx supabase link --project-ref <project-ref>

# 3. Push schema migrations, RLS policies, views, and audit triggers
pnpm dlx supabase db push
```

> **CRITICAL WARNING:** **NEVER** run `supabase/seed.sql` against production! That file contains local development test passwords (`DevPartner!2026`) and placeholder listings.

Deploy all **6 Edge Functions** (remember `verify_jwt = false` is already configured in `supabase/config.jsonc` because each function enforces strict internal auth and CORS):

```powershell
pnpm dlx supabase functions deploy manage-admin
pnpm dlx supabase functions deploy cloudinary-media
pnpm dlx supabase functions deploy submit-inquiry
pnpm dlx supabase functions deploy subscribe-alert
pnpm dlx supabase functions deploy match-property-alerts
pnpm dlx supabase functions deploy daily-maintenance
```

---

## 3. Configure Production Edge Function Secrets

Generate a strong random `CRON_SECRET` (at least 32 bytes / 64 hex chars):

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Set all required secrets in production Supabase (replace placeholder values — lock `ALLOWED_ORIGINS` to your **exact** Cloudflare Pages origin with **no trailing slash** and **no wildcard**):

```powershell
pnpm dlx supabase secrets set `
  ALLOWED_ORIGINS="https://<your-project>.pages.dev" `
  CLOUDINARY_CLOUD_NAME="<your-cloud-name>" `
  CLOUDINARY_API_KEY="<your-api-key>" `
  CLOUDINARY_API_SECRET="<your-api-secret>" `
  BREVO_API_KEY="<your-brevo-api-key>" `
  BREVO_SENDER_EMAIL="<verified-sender-email>" `
  BREVO_SENDER_NAME="Shraddha Associates" `
  TELEGRAM_BOT_TOKEN="<your-bot-token>" `
  TELEGRAM_CHAT_ID="<negative-group-chat-id>" `
  CRON_SECRET="<generated-64-hex-secret>"
```

Verify secrets are registered (values stay masked):

```powershell
pnpm dlx supabase secrets list
```

> **Note:** When you attach a custom domain later (e.g. `https://shraddhaassociates.in`), update `ALLOWED_ORIGINS` as a comma-separated list (`https://<your-project>.pages.dev,https://shraddhaassociates.in`) and add it to Supabase **Authentication → URL Configuration → Redirect URLs**.

---

## 4. Safely Onboard the 3 Founding `super_admin` Accounts

Because public signups are disabled and `supabase/seed.sql` is never run in production, onboard the 3 founding partners directly:

1. In **Supabase Dashboard → Authentication → Users → Add User**, create each partner with their real email and a **unique strong temporary password** (check *"Auto Confirm User"*):
   - **Naresh Kumar** — `nareshkumareldeco@gmail.com` (Phone: `7838683434`)
   - **Sanjay Singh** — `spsanjaygaur@gmail.com` (Phones: `9899009222`, `9899668626`)
   - **Rahul Kumar** — `rahuljumar@gmail.com` (Phone: `7903450833`)
2. Copy each user's UUID from the Users table and insert their `admin_profiles` rows in **Supabase Dashboard → SQL Editor**:

```sql
INSERT INTO public.admin_profiles (user_id, full_name, email, phones, role, is_active)
VALUES
  ('<naresh-user-uuid>', 'Naresh Kumar', 'nareshkumareldeco@gmail.com', ARRAY['7838683434'], 'super_admin', true),
  ('<sanjay-user-uuid>', 'Sanjay Singh', 'spsanjaygaur@gmail.com', ARRAY['9899009222', '9899668626'], 'super_admin', true),
  ('<rahul-user-uuid>',  'Rahul Kumar',  'rahuljumar@gmail.com',   ARRAY['7903450833'], 'super_admin', true);
```

3. *(Alternative)* Bootstrap only Naresh Kumar via SQL above, sign in at `/admin/login`, and create Sanjay Singh and Rahul Kumar directly from `/admin/team` so `ADMIN_INVITE` audit records are logged immediately.
4. Have each partner sign in at `/admin/login`, verify their name and `Super Admin` badge appear in the top bar, confirm `/admin` (Master Activity Dashboard) loads cleanly, and ask each partner to rotate their password immediately via Supabase Auth password recovery.

---

## 5. Connect Cloudflare Pages & GitHub Actions Secrets

### 5.1 Cloudflare Pages
1. In Cloudflare Dashboard → **Workers & Pages → Create → Pages → Connect to Git**.
2. Select the `Shraddha Associates` GitHub repository and branch `main`.
3. Configure build settings:
   - **Framework preset:** `None` (or `Vite`)
   - **Build command:** `pnpm build`
   - **Build output directory:** `dist`
4. Add **Environment Variables** (for both Production and Preview if desired — **public keys only**):
   - `NODE_VERSION` = `22`
   - `VITE_SUPABASE_URL` = `https://<project-ref>.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = `<your-supabase-anon-key>`
   - `VITE_CLOUDINARY_CLOUD_NAME` = `<your-cloud-name>`
5. Trigger the first deployment. Cloudflare Pages automatically applies `public/_headers` (CSP & security headers) and `public/_redirects` (SPA routing fallback).

### 5.2 GitHub Actions Secrets (Daily SLA & Stale-Listing Maintenance)
1. In your GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**:
   - `SUPABASE_URL` = `https://<project-ref>.supabase.co`
   - `CRON_SECRET` = exact same value configured in Supabase Edge Function secrets (Section 3)
2. Go to **Actions → Daily SLA & Stale-Listing Maintenance → Run workflow** once to confirm it returns HTTP `200` and triggers `.github/workflows/daily-maintenance.yml` (runs daily at `03:00 UTC` / `08:30 IST`, also keeping Supabase Free active during normal operations).

---

## 6. Post-Launch Verification Checklist & Monthly Backup Routine

Run these checks right after launch:

- [ ] **Security Headers & CSP Check:** Open browser DevTools → Network on `/`, `/properties`, `/contact`, and `/admin/login`:
  - Response includes `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Strict-Transport-Security`.
  - Console shows **0 CSP violations** and **0 errors** (Google Fonts load, Cloudinary images load, Supabase REST/Realtime connects over `https://` and `wss://`).
  - `/assets/*` serves `Cache-Control: public, max-age=31536000, immutable`; `/index.html` serves `Cache-Control: no-cache`.
  - Direct navigation to `/properties` and `/admin/login` (and hard refresh) returns HTTP `200` (SPA `_redirects`).
- [ ] **End-to-End Inquiry Alert Test:** Submit a real test inquiry from `/contact` (include a test email you control):
  - Appears live in `/admin/messages`.
  - Instant notification arrives in the **3-partner Telegram group**.
  - Assigned partner receives the **Brevo email alert**.
  - Buyer test email receives the **acknowledgment email**.
  - Clean up the test inquiry afterward (or mark it `closed`).
- [ ] **Signed Media Upload & Delete Test:** In `/admin/properties`, upload a test image to a draft property, confirm it renders from `https://res.cloudinary.com/...` with the `Shraddha Associates` watermark, then delete the media item and confirm it disappears from both Postgres and Cloudinary Media Library.
- [ ] **Master Activity Dashboard Audit Check:** Open `/admin` and verify the test property/inquiry mutations appear in the live audit feed with actor name, timestamp, and Before/After JSON Diff Drawer, and that the **Free-Tier Health Monitor** reports DB size cleanly.
- [ ] **PDF Brochure & `.ics` Check:** Download a PDF brochure on a published `/properties/:slug` page (confirm QR code scans to the live URL) and download a `.ics` calendar invite from a test site-visit submission.
- [ ] **Saved-Search Match Alerts:** Submit a saved-search alert via *"Get Property Match Alerts"* and verify `subscribe-alert` succeeds.

### Monthly 1-Click Backup Routine (Partners)
On the **1st of every month**:
1. Any active partner signs in at `/admin`.
2. In the **Free-Tier Health Monitor** card on the Master Activity Dashboard, click **Download Full Backup (JSON)** (and optionally **Export Inquiries (CSV)**).
3. Save the dated file into a private partner Google Drive folder (never commit backups to Git).
4. Review the Supabase 500 MB DB bar — if usage ever exceeds **70%**, archive old closed inquiries or prune unused logs after verifying the backup opens cleanly.
