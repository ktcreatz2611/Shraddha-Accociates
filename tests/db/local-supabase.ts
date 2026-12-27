import { type ChildProcess, execFileSync, spawn } from 'node:child_process'

export interface LocalSupabaseCredentials {
  API_URL: string
  ANON_KEY: string
  SERVICE_ROLE_KEY: string
}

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

async function isEdgeFunctionReachable(url: string): Promise<boolean> {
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

/**
 * Ensures the local `manage-admin` Edge Function is reachable on `API_URL`.
 * If not already served, starts `supabase functions serve` and returns a cleanup callback.
 */
export async function ensureManageAdminFunction(apiUrl: string): Promise<{
  functionUrl: string
  stop: () => void
}> {
  const functionUrl = `${apiUrl.replace(/\/$/, '')}/functions/v1/manage-admin`

  if (await isEdgeFunctionReachable(functionUrl)) {
    return {
      functionUrl,
      stop: () => {
        // Already running externally; leave it running.
      },
    }
  }

  const isWin = process.platform === 'win32'
  const cmd = isWin ? (process.env.ComSpec ?? 'cmd.exe') : 'pnpm'
  const args = isWin
    ? ['/c', 'pnpm', 'dlx', 'supabase', 'functions', 'serve', 'manage-admin', '--no-verify-jwt']
    : ['dlx', 'supabase', 'functions', 'serve', 'manage-admin', '--no-verify-jwt']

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
      throw new Error(
        `supabase functions serve exited prematurely (code ${String(child.exitCode)}): ${outputBuf.trim()}`,
      )
    }
    if (await isEdgeFunctionReachable(functionUrl)) {
      return {
        functionUrl,
        stop: () => {
          terminateChildProcess(child)
        },
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }

  terminateChildProcess(child)
  throw new Error(
    `Timed out waiting for local manage-admin Edge Function at ${functionUrl}\n${outputBuf.trim()}`,
  )
}
