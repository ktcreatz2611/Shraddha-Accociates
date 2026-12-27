import { execFileSync } from 'node:child_process'

import { defineConfig, devices } from '@playwright/test'

function getLocalSupabaseEnv(): { apiUrl: string; anonKey: string } {
  const isWin = process.platform === 'win32'
  const cmd = isWin ? (process.env.ComSpec ?? 'cmd.exe') : 'pnpm'
  const args = isWin
    ? ['/c', 'pnpm', 'dlx', 'supabase', 'status', '-o', 'json']
    : ['dlx', 'supabase', 'status', '-o', 'json']

  const raw = execFileSync(cmd, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('Could not parse JSON from `supabase status -o json`. Is local Supabase running?')
  }
  const parsed = JSON.parse(raw.slice(start, end + 1)) as {
    API_URL?: string
    ANON_KEY?: string
  }
  if (!parsed.API_URL || !parsed.ANON_KEY) {
    throw new Error('Missing API_URL or ANON_KEY from local `supabase status`.')
  }
  return { apiUrl: parsed.API_URL, anonKey: parsed.ANON_KEY }
}

const localEnv = getLocalSupabaseEnv()

export default defineConfig({
  testDir: './e2e-local',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  timeout: 60_000,
  use: {
    baseURL: 'http://127.0.0.1:4174',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'pnpm build && pnpm preview --port 4174 --host 127.0.0.1 --strictPort',
    url: 'http://127.0.0.1:4174',
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      VITE_SUPABASE_URL: localEnv.apiUrl,
      VITE_SUPABASE_ANON_KEY: localEnv.anonKey,
      VITE_CLOUDINARY_CLOUD_NAME: 'local-dev-cloud',
    },
  },
})
