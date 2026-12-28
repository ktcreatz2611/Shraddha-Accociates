import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

const ROOT_DIR = process.cwd()
const DIST_DIR = path.join(ROOT_DIR, 'dist')

const FORBIDDEN_SECRET_NAMES = [
  'SUPABASE_SERVICE_ROLE_KEY',
  'CLOUDINARY_API_SECRET',
  'BREVO_API_KEY',
  'TELEGRAM_BOT_TOKEN',
  'CRON_SECRET',
]

const LAZY_ONLY_CHUNKS = ['three-vendor', 'jspdf', 'qrcode', 'pdfBrochure']

const BINARY_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.avif',
  '.gif',
  '.ico',
  '.woff',
  '.woff2',
  '.ttf',
  '.otf',
])

function walkFiles(dir) {
  const results = []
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

function fail(message) {
  console.error(`[audit:dist] FAIL: ${message}`)
  process.exitCode = 1
}

if (!existsSync(DIST_DIR)) {
  console.error('[audit:dist] FAIL: dist/ directory does not exist. Run `pnpm build` first.')
  process.exit(1)
}

const distFiles = walkFiles(DIST_DIR)
const errors = []

// 1. Confirm no source maps were published in production dist/
const sourceMaps = distFiles.filter((filePath) => filePath.endsWith('.map'))
if (sourceMaps.length > 0) {
  for (const mapPath of sourceMaps) {
    errors.push(`Unexpected source map in dist/: ${path.relative(ROOT_DIR, mapPath)}`)
  }
}

// 2. Scan all generated text files in dist/ for server-only secret names
for (const filePath of distFiles) {
  const ext = path.extname(filePath).toLowerCase()
  if (BINARY_EXTENSIONS.has(ext)) continue
  const relPath = path.relative(ROOT_DIR, filePath).replace(/\\/g, '/')
  const content = readFileSync(filePath, 'utf8')
  for (const secretName of FORBIDDEN_SECRET_NAMES) {
    if (content.includes(secretName)) {
      errors.push(`Secret name "${secretName}" found in ${relPath}`)
    }
  }
}

// 3. Verify dist/index.html does not reference or modulepreload lazy-only chunks
const indexHtmlPath = path.join(DIST_DIR, 'index.html')
if (!existsSync(indexHtmlPath)) {
  errors.push('Missing dist/index.html')
} else {
  const indexHtml = readFileSync(indexHtmlPath, 'utf8')
  for (const chunkName of LAZY_ONLY_CHUNKS) {
    if (indexHtml.includes(chunkName)) {
      errors.push(`dist/index.html references lazy-only chunk "${chunkName}"`)
    }
  }

  // Locate main entry module script(s) referenced in dist/index.html
  const entryMatches = [
    ...indexHtml.matchAll(/<script\b[^>]*type=["']module["'][^>]*src=["']([^"']+)["'][^>]*>/gi),
  ]
  const entryFiles = new Set()
  for (const match of entryMatches) {
    const src = match[1]
    if (!src) continue
    const cleanSrc = src.replace(/^\//, '').split('?')[0]
    if (cleanSrc) {
      entryFiles.add(path.join(DIST_DIR, cleanSrc))
    }
  }

  // Also ensure any dist/assets/index-*.js chunk is checked
  const assetsDir = path.join(DIST_DIR, 'assets')
  if (existsSync(assetsDir)) {
    for (const file of readdirSync(assetsDir)) {
      if (/^index-.*\.js$/.test(file)) {
        entryFiles.add(path.join(assetsDir, file))
      }
    }
  }

  if (entryFiles.size === 0) {
    errors.push('Could not locate main entry JS chunk in dist/')
  }

  for (const entryFile of entryFiles) {
    if (!existsSync(entryFile)) {
      errors.push(`Referenced entry chunk not found: ${path.relative(ROOT_DIR, entryFile)}`)
      continue
    }
    const relPath = path.relative(ROOT_DIR, entryFile).replace(/\\/g, '/')
    const code = readFileSync(entryFile, 'utf8')

    // Match static ES imports/exports (`import ... from "..."`, `import"..."`, `export ... from "..."`)
    const staticImportRegex =
      /\b(?:import|export)\b(?:\s*[\s\S]*?\bfrom\b\s*|\s*)["']([^"']+)["']/g
    let match = staticImportRegex.exec(code)
    while (match !== null) {
      const specifier = match[1] ?? ''
      for (const chunkName of LAZY_ONLY_CHUNKS) {
        if (specifier.includes(chunkName)) {
          errors.push(`Static import of "${specifier}" (${chunkName}) found in ${relPath}`)
        }
      }
      match = staticImportRegex.exec(code)
    }

    const sizeKb = (statSync(entryFile).size / 1024).toFixed(2)
    console.log(`[audit:dist] Entry chunk: ${relPath} (${sizeKb} kB)`)
  }
}

if (errors.length > 0) {
  for (const err of errors) {
    fail(err)
  }
  process.exit(1)
}

console.log(
  `[audit:dist] OK — scanned ${String(distFiles.length)} file(s), 0 secret names, 0 source maps, 0 static lazy-chunk imports.`,
)
