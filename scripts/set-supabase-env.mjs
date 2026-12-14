// Saves the Supabase connection values into .env.local without an editor.
//
//   npm run setup:supabase
//
// Asks for the Project URL (shown) and the secret key (hidden while you
// paste it), checks they look right, writes them into .env.local and
// keeps every other line. The publishable key is asked for only if it is
// still empty. Nothing is printed back except "saved".
//
// Options (for testing): --file <path> writes another file instead.
// When input is piped instead of typed, one value is read per line.

import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { createInterface } from 'node:readline'

const fileArg = process.argv.indexOf('--file')
const FILE = fileArg > -1 ? process.argv[fileArg + 1] : '.env.local'

function fail(message) {
  console.error(`\n✖ ${message}\n`)
  process.exit(1)
}

if (!existsSync(FILE)) fail(`${FILE} not found. Run this from the apf-kcfa-voting folder.`)

// --- input helpers ---------------------------------------------------------
const piped = !process.stdin.isTTY
let pipedLines = null
async function nextPipedLine() {
  if (!pipedLines) {
    const rl = createInterface({ input: process.stdin })
    pipedLines = []
    for await (const line of rl) pipedLines.push(line)
  }
  return pipedLines.shift() ?? ''
}

function ask(question) {
  if (piped) {
    process.stdout.write(question + '\n')
    return nextPipedLine()
  }
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout })
    rl.question(question, (answer) => {
      rl.close()
      resolve(answer)
    })
  })
}

/** Reads a line without echoing it. Handles pasting, backspace and Ctrl+C. */
function askHidden(question) {
  if (piped) {
    process.stdout.write(question + '\n')
    return nextPipedLine()
  }
  return new Promise((resolve) => {
    const { stdin, stdout } = process
    stdout.write(question)
    stdin.setRawMode(true)
    stdin.resume()
    stdin.setEncoding('utf8')
    let value = ''
    const finish = () => {
      stdin.setRawMode(false)
      stdin.pause()
      stdin.removeListener('data', onData)
      stdout.write(value ? `  (received ${value.length} characters)\n` : '\n')
      resolve(value)
    }
    const onData = (chunk) => {
      // Strip bracketed-paste markers and other escape sequences.
      const text = chunk.replace(/\x1b\[[0-9;?]*[A-Za-z~]/g, '')
      for (const ch of text) {
        if (ch === '\r' || ch === '\n') return finish()
        if (ch === '\u0003') {
          stdin.setRawMode(false)
          stdout.write('\nCancelled. Nothing was saved.\n')
          process.exit(130)
        }
        if (ch === '\u007f' || ch === '\b') value = value.slice(0, -1)
        else if (ch >= ' ') value += ch
      }
    }
    stdin.on('data', onData)
  })
}

// --- validation ------------------------------------------------------------
function jwtRole(key) {
  if (!/^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(key)) return null
  try {
    return JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString('utf8')).role ?? 'unknown'
  } catch {
    return 'unknown'
  }
}

/** Accepts https://<ref>.supabase.co, or a dashboard link containing /project/<ref>. */
function normaliseUrl(input) {
  const s = input.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '')
  const dash = s.match(/supabase\.com\/dashboard\/project\/([a-z0-9]{20})/)
  if (dash) return `https://${dash[1]}.supabase.co`
  if (/^https:\/\/[a-z0-9]{20}\.supabase\.(co|in)$/.test(s)) return s
  if (/^[a-z0-9]{20}$/.test(s)) return `https://${s}.supabase.co`
  return null
}

// --- read current file -----------------------------------------------------
const original = readFileSync(FILE, 'utf8')
const eol = original.includes('\r\n') ? '\r\n' : '\n'
const lines = original.split(/\r?\n/)
const current = (name) => {
  const line = lines.find((l) => l.startsWith(`${name}=`))
  return line ? line.slice(name.length + 1).trim() : ''
}

console.log('\nKCFA: save Supabase connection values into .env.local')
console.log('Copy each value from your Supabase project (Project Settings), paste it, press Enter.\n')

const updates = {}

// 1. Project URL (public).
const haveUrl = current('NEXT_PUBLIC_SUPABASE_URL')
if (haveUrl) {
  const keep = (await ask(`Project URL is already set (${haveUrl}). Press Enter to keep it, or paste a new one: `)).trim()
  if (keep) {
    const url = normaliseUrl(keep)
    if (!url) fail('That does not look like a Supabase Project URL (https://<project-ref>.supabase.co).')
    updates.NEXT_PUBLIC_SUPABASE_URL = url
  }
} else {
  const url = normaliseUrl(await ask('1) Project URL (Project Settings → Data API), e.g. https://abcd….supabase.co : '))
  if (!url) fail('That does not look like a Supabase Project URL (https://<project-ref>.supabase.co).')
  updates.NEXT_PUBLIC_SUPABASE_URL = url
}

// 2. Publishable key (public) — only if missing.
if (!current('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY') && !current('NEXT_PUBLIC_SUPABASE_ANON_KEY')) {
  const pub = (await ask('2) Publishable key (Project Settings → API Keys, starts sb_publishable_): ')).trim()
  if (pub.startsWith('sb_secret_') || jwtRole(pub) === 'service_role') fail('That is the SECRET key. Paste the publishable key here.')
  if (!pub.startsWith('sb_publishable_') && jwtRole(pub) !== 'anon') fail('That does not look like a publishable key (sb_publishable_…).')
  updates.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = pub
}

// 3. Secret key (hidden).
const haveSecret = Boolean(current('SUPABASE_SERVICE_ROLE_KEY'))
const secretPrompt = haveSecret
  ? '3) Secret key is already set. Press Enter to keep it, or paste a new one (hidden): '
  : '3) Secret key (Project Settings → API Keys → Secret keys, starts sb_secret_). Paste it, it stays hidden, then press Enter: '
const secret = (await askHidden(secretPrompt)).trim()
if (secret) {
  if (secret.startsWith('sb_publishable_') || jwtRole(secret) === 'anon') fail('That is the publishable key. The secret key starts with sb_secret_.')
  if (!secret.startsWith('sb_secret_') && jwtRole(secret) !== 'service_role') fail('That does not look like a secret key (sb_secret_…). Nothing was saved.')
  updates.SUPABASE_SERVICE_ROLE_KEY = secret
} else if (!haveSecret) {
  fail('No secret key entered. Nothing was saved.')
}

// --- write -----------------------------------------------------------------
for (const [name, value] of Object.entries(updates)) {
  const i = lines.findIndex((l) => l.startsWith(`${name}=`))
  if (i > -1) lines[i] = `${name}=${value}`
  else lines.push(`${name}=${value}`)
}
writeFileSync(FILE, lines.join(eol), 'utf8')
const saved = Object.keys(updates)
console.log(`\n✔ Saved to ${FILE}: ${saved.length ? saved.join(', ') : 'nothing changed'}.`)
console.log('  (Values are not shown. If Notepad has this file open, close it WITHOUT saving.)\n')
