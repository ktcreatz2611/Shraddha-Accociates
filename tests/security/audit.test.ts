// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

const ROOT_DIR = process.cwd()

const FORBIDDEN_SRC_TOKENS = [
  'dangerouslySetInnerHTML',
  'SUPABASE_SERVICE_ROLE_KEY',
  'CLOUDINARY_API_SECRET',
  'BREVO_API_KEY',
  'TELEGRAM_BOT_TOKEN',
  'CRON_SECRET',
] as const

function walkFiles(dir: string): string[] {
  const results: string[] = []
  for (const entry of readdirSync(dir)) {
    const fullPath = path.join(dir, entry)
    const stats = statSync(fullPath)
    if (stats.isDirectory()) {
      results.push(...walkFiles(fullPath))
    } else if (stats.isFile()) {
      results.push(fullPath)
    }
  }
  return results
}

describe('Security, Secret-Leak, RLS & Production Headers Audit', () => {
  it('contains zero forbidden secret key names or dangerouslySetInnerHTML in src/', () => {
    const srcFiles = walkFiles(path.join(ROOT_DIR, 'src'))
    expect(srcFiles.length).toBeGreaterThan(0)

    const findings: string[] = []
    for (const filePath of srcFiles) {
      const content = readFileSync(filePath, 'utf8')
      const relPath = path.relative(ROOT_DIR, filePath).replace(/\\/g, '/')
      for (const token of FORBIDDEN_SRC_TOKENS) {
        if (content.includes(token)) {
          findings.push(`${relPath}: contains forbidden token "${token}"`)
        }
      }
    }

    expect(findings).toEqual([])
  })

  it('enables and forces Row-Level Security on every public table in supabase/migrations/', () => {
    const migrationsDir = path.join(ROOT_DIR, 'supabase', 'migrations')
    const sqlFiles = walkFiles(migrationsDir)
      .filter((filePath) => filePath.endsWith('.sql'))
      .sort()
    expect(sqlFiles.length).toBeGreaterThan(0)

    const combinedSql = sqlFiles.map((filePath) => readFileSync(filePath, 'utf8')).join('\n')

    const createTableRegex =
      /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:public\.)?("?[a-zA-Z_][a-zA-Z0-9_]*"?)\s*\(/gi
    const tables = new Set<string>()
    let match = createTableRegex.exec(combinedSql)
    while (match !== null) {
      const tableName = match[1]?.replace(/"/g, '').toLowerCase()
      if (tableName) {
        tables.add(tableName)
      }
      match = createTableRegex.exec(combinedSql)
    }

    expect(tables.size).toBeGreaterThan(0)

    const missingRls: string[] = []
    for (const table of tables) {
      const enablePattern = new RegExp(
        `ALTER\\s+TABLE\\s+(?:ONLY\\s+)?(?:public\\.)?"?${table}"?\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`,
        'i',
      )
      const forcePattern = new RegExp(
        `ALTER\\s+TABLE\\s+(?:ONLY\\s+)?(?:public\\.)?"?${table}"?\\s+FORCE\\s+ROW\\s+LEVEL\\s+SECURITY`,
        'i',
      )

      if (!enablePattern.test(combinedSql)) {
        missingRls.push(`public.${table}: missing ENABLE ROW LEVEL SECURITY`)
      }
      if (!forcePattern.test(combinedSql)) {
        missingRls.push(`public.${table}: missing FORCE ROW LEVEL SECURITY`)
      }
    }

    expect(missingRls).toEqual([])
  })

  it('defines valid Cloudflare Pages _redirects SPA fallback', () => {
    const redirectsPath = path.join(ROOT_DIR, 'public', '_redirects')
    const content = readFileSync(redirectsPath, 'utf8')
    const lines = content
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith('#'))

    expect(lines).toContain('/* /index.html 200')
  })

  it('defines valid Cloudflare Pages _headers with single-line CSP and required security headers', () => {
    const headersPath = path.join(ROOT_DIR, 'public', '_headers')
    const content = readFileSync(headersPath, 'utf8')
    const lines = content.split(/\r?\n/)

    const globalIdx = lines.findIndex((line) => line.trim() === '/*')
    expect(globalIdx).toBeGreaterThanOrEqual(0)

    // Collect indented header lines belonging to `/*` block
    const globalHeaders: string[] = []
    for (let i = globalIdx + 1; i < lines.length; i += 1) {
      const line = lines[i] ?? ''
      if (line.trim() === '' || line.trim().startsWith('#')) {
        if (globalHeaders.length > 0 && line.trim() === '') break
        continue
      }
      if (!/^\s+/.test(line)) break
      globalHeaders.push(line)
    }

    const cspLines = globalHeaders.filter((line) => /^\s+Content-Security-Policy:/i.test(line))
    expect(cspLines).toHaveLength(1)

    const cspLine = cspLines[0] ?? ''
    expect(cspLine).not.toMatch(/[\r\n]/)

    // Ensure the line immediately after CSP is either blank, a new path rule, or another Header: value
    const cspLineIndexInFile = lines.indexOf(cspLine)
    const nextLine = lines[cspLineIndexInFile + 1] ?? ''
    if (nextLine.trim() !== '' && !nextLine.trim().startsWith('#') && /^\s+/.test(nextLine)) {
      expect(nextLine).toMatch(/^\s+[A-Za-z-]+:\s+/)
    }

    const cspValue = cspLine.replace(/^\s+Content-Security-Policy:\s*/i, '').trim()
    expect(cspValue).toContain("default-src 'self'")
    expect(cspValue).toContain("script-src 'self'")
    expect(cspValue).not.toMatch(/script-src[^;]*'unsafe-inline'/)
    expect(cspValue).not.toMatch(/script-src[^;]*'unsafe-eval'/)
    expect(cspValue).toContain("object-src 'none'")
    expect(cspValue).toContain("base-uri 'self'")
    expect(cspValue).toContain("form-action 'self'")
    expect(cspValue).toContain("frame-ancestors 'none'")
    expect(cspValue).toContain('upgrade-insecure-requests')
    expect(cspValue).toContain('https://fonts.googleapis.com')
    expect(cspValue).toContain('https://fonts.gstatic.com')
    expect(cspValue).toContain('https://res.cloudinary.com')
    expect(cspValue).toContain('https://api.cloudinary.com')
    expect(cspValue).toContain('https://*.supabase.co')
    expect(cspValue).toContain('wss://*.supabase.co')

    const joined = globalHeaders.join('\n')
    expect(joined).toContain('X-Content-Type-Options: nosniff')
    expect(joined).toContain('X-Frame-Options: DENY')
    expect(joined).toContain('Referrer-Policy: strict-origin-when-cross-origin')
    expect(joined).toContain(
      'Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    )
    expect(joined).toContain('Strict-Transport-Security: max-age=31536000; includeSubDomains')

    expect(content).toContain('/assets/*')
    expect(content).toContain('Cache-Control: public, max-age=31536000, immutable')
    expect(content).toContain('/index.html')
    expect(content).toContain('Cache-Control: no-cache')
  })
})
