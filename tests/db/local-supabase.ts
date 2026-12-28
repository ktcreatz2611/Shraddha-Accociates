import { type ChildProcess, execFileSync, spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export interface LocalSupabaseCredentials {
  API_URL: string
  ANON_KEY: string
  SERVICE_ROLE_KEY: string
}

/**
 * Local-only dummy Cloudinary runtime settings injected strictly into
 * `supabase functions serve --env-file <tmp>` during automated local tests.
 * Never used in production and never written into the repository or `.env*`.
 */
export const LOCAL_TEST_CLOUDINARY = {
  cloudName: 'local-dev-cloud',
  apiKey: 'local-test-api-key',
  apiSecret: 'local-test-api-secret-value',
} as const

/**
 * Local-only test CRON_SECRET injected strictly into the local Edge Runtime
 * for `daily-maintenance` verification. Never committed as a real secret or used in prod.
 */
export const LOCAL_TEST_CRON_SECRET = 'local-test-cron-secret-step-08'

/**
 * Reads local Supabase credentials dynamically from `pnpm dlx supabase status -o json`.
 */
export function getLocalSupabaseCredentials(): LocalSupabaseCredentials {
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
    throw new Error(
      'Could not parse JSON output from `supabase status -o json`. Is local Supabase running?',
    )
  }

  const parsed = JSON.parse(raw.slice(start, end + 1)) as Partial<LocalSupabaseCredentials>
  if (!parsed.API_URL || !parsed.ANON_KEY || !parsed.SERVICE_ROLE_KEY) {
    throw new Error('Missing API_URL, ANON_KEY, or SERVICE_ROLE_KEY from local `supabase status`.')
  }

  return {
    API_URL: parsed.API_URL,
    ANON_KEY: parsed.ANON_KEY,
    SERVICE_ROLE_KEY: parsed.SERVICE_ROLE_KEY,
  }
}

async function isOptionsReachable(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      method: 'OPTIONS',
      headers: { Origin: 'http://127.0.0.1:4174' },
      signal: AbortSignal.timeout(3000),
    })
    return res.status === 204 || res.status === 200
  } catch {
    return false
  }
}

async function isExpectedPostStatus(url: string, expectedStatus: number): Promise<boolean> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Origin: 'http://127.0.0.1:4174',
        'Content-Type': 'application/json',
      },
      body: '{}',
      signal: AbortSignal.timeout(3000),
    })
    return res.status === expectedStatus
  } catch {
    return false
  }
}

function terminateChildProcess(child: ChildProcess): void {
  if (child.exitCode !== null || !child.pid) return
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
      })
    } else {
      child.kill('SIGTERM')
    }
  } catch {
    // Process may have already exited.
  }
}

function createTempEdgeEnvFile(): { envFilePath: string; cleanup: () => void } {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'shraddha-edge-env-'))
  const envFilePath = path.join(dir, 'functions.env')
  const contents = [
    `CLOUDINARY_CLOUD_NAME=${LOCAL_TEST_CLOUDINARY.cloudName}`,
    `CLOUDINARY_API_KEY=${LOCAL_TEST_CLOUDINARY.apiKey}`,
    `CLOUDINARY_API_SECRET=${LOCAL_TEST_CLOUDINARY.apiSecret}`,
    'CLOUDINARY_LOCAL_TEST_BYPASS=true',
    `CRON_SECRET=${LOCAL_TEST_CRON_SECRET}`,
    '',
  ].join('\n')
  writeFileSync(envFilePath, contents, { encoding: 'utf8', mode: 0o600 })
  return {
    envFilePath,
    cleanup: () => {
      try {
        rmSync(dir, { recursive: true, force: true })
      } catch {
        // Temp directory may already be removed.
      }
    },
  }
}

export interface LocalEdgeFunctionsHandle {
  manageAdminUrl: string
  cloudinaryMediaUrl: string
  submitInquiryUrl: string
  subscribeAlertUrl: string
  matchPropertyAlertsUrl: string
  dailyMaintenanceUrl: string
  functionUrl: string
  stop: () => void
}

/**
 * Ensures all 6 Edge Functions are served on `apiUrl` with local-only test env vars strictly
 * inside the local test runtime.
 */
export async function ensureLocalEdgeFunctions(
  apiUrl: string,
): Promise<LocalEdgeFunctionsHandle> {
  const base = apiUrl.replace(/\/$/, '')
  const manageAdminUrl = `${base}/functions/v1/manage-admin`
  const cloudinaryMediaUrl = `${base}/functions/v1/cloudinary-media`
  const submitInquiryUrl = `${base}/functions/v1/submit-inquiry`
  const subscribeAlertUrl = `${base}/functions/v1/subscribe-alert`
  const matchPropertyAlertsUrl = `${base}/functions/v1/match-property-alerts`
  const dailyMaintenanceUrl = `${base}/functions/v1/daily-maintenance`

  const checkAll = async () =>
    Promise.all([
      isOptionsReachable(manageAdminUrl),
      isExpectedPostStatus(cloudinaryMediaUrl, 401),
      isExpectedPostStatus(submitInquiryUrl, 400),
      isExpectedPostStatus(subscribeAlertUrl, 400),
      isExpectedPostStatus(matchPropertyAlertsUrl, 401),
      // With CRON_SECRET configured, missing x-cron-secret must return 401 (never 500 or 404).
      isExpectedPostStatus(dailyMaintenanceUrl, 401),
    ])

  const initialChecks = await checkAll()
  if (initialChecks.every(Boolean)) {
    return {
      manageAdminUrl,
      cloudinaryMediaUrl,
      submitInquiryUrl,
      subscribeAlertUrl,
      matchPropertyAlertsUrl,
      dailyMaintenanceUrl,
      functionUrl: manageAdminUrl,
      stop: () => {
        // Already running externally with full configuration; leave it running.
      },
    }
  }

  // Replace stale edge runtime container (missing new functions or local env vars).
  try {
    execFileSync('docker', ['rm', '-f', 'supabase_edge_runtime_Shraddha_Associates'], {
      stdio: 'ignore',
    })
  } catch {
    // Container may not exist yet.
  }

  const tempEnv = createTempEdgeEnvFile()
  const isWin = process.platform === 'win32'
  const cmd = isWin ? (process.env.ComSpec ?? 'cmd.exe') : 'pnpm'
  const args = isWin
    ? [
        '/c',
        'pnpm',
        'dlx',
        'supabase',
        'functions',
        'serve',
        '--no-verify-jwt',
        '--env-file',
        tempEnv.envFilePath,
      ]
    : ['dlx', 'supabase', 'functions', 'serve', '--no-verify-jwt', '--env-file', tempEnv.envFilePath]

  const child = spawn(cmd, args, {
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  let outputBuf = ''
  child.stdout.on('data', (chunk: Buffer) => {
    outputBuf += chunk.toString('utf8')
  })
  child.stderr.on('data', (chunk: Buffer) => {
    outputBuf += chunk.toString('utf8')
  })

  const deadline = Date.now() + 90_000
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      tempEnv.cleanup()
      throw new Error(
        `supabase functions serve exited prematurely (code ${String(child.exitCode)}): ${outputBuf.trim()}`,
      )
    }
    const checks = await checkAll()
    if (checks.every(Boolean)) {
      return {
        manageAdminUrl,
        cloudinaryMediaUrl,
        submitInquiryUrl,
        subscribeAlertUrl,
        matchPropertyAlertsUrl,
        dailyMaintenanceUrl,
        functionUrl: manageAdminUrl,
        stop: () => {
          terminateChildProcess(child)
          tempEnv.cleanup()
        },
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 750))
  }

  terminateChildProcess(child)
  tempEnv.cleanup()
  throw new Error(
    `Timed out waiting for local Edge Functions on ${base}\n${outputBuf.trim()}`,
  )
}

/**
 * Backwards-compatible wrapper for existing Step 4 tests; serves all local Edge Functions.
 */
export async function ensureManageAdminFunction(apiUrl: string): Promise<{
  functionUrl: string
  stop: () => void
}> {
  const handle = await ensureLocalEdgeFunctions(apiUrl)
  return {
    functionUrl: handle.manageAdminUrl,
    stop: handle.stop,
  }
}
