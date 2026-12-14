// Checks that this project is really connected to a correctly set-up
// Supabase database, without changing any data.
//
//   npm run check:supabase
//
// Reads .env.local (npm loads it). Prints PASS / WARN / FAIL lines and
// never prints key values. Exit code 1 if anything FAILs.
//
// What it does, in order:
//   1. Checks the environment variables (and that no secret key is in a
//      NEXT_PUBLIC_ variable, which would leak it to every visitor).
//   2. Connects with the publishable key, the way a visitor's browser does:
//      settings, the 7 nominees, the account shown for each nominee, and
//      that private tables are hidden.
//   3. Reads Auth settings (are public sign-ups switched off?).
//   4. Connects with the secret key, the way the server does: payment
//      accounts, StrongXMedia's assignment, storage buckets, poster
//      migration, and whether an admin exists.
//
// The only write it attempts is a no-op as a visitor (setting a nominee's
// sort order to the value it already has) to prove visitors are refused.

import { createClient } from '@supabase/supabase-js'

const results = []
const record = (level, label, detail = '') => {
  results.push(level)
  const icon = { PASS: 'PASS', WARN: 'WARN', FAIL: 'FAIL', INFO: 'INFO' }[level]
  console.log(`  ${icon}  ${label}${detail ? ` — ${detail}` : ''}`)
}
const pass = (l, d) => record('PASS', l, d)
const warn = (l, d) => record('WARN', l, d)
const fail = (l, d) => record('FAIL', l, d)
const info = (l, d) => record('INFO', l, d)

const OPAY = { bank: 'OPay', number: '8111234190', name: 'Omale Armstrong O.' }
const MONIEPOINT = { bank: 'Moniepoint', number: '9114644158', name: 'Solomon Ojonugwa David' }
const STRONGX_SLUG = 'strongxmedia'
const EXPECTED_NOMINEES = 7

/** Role claim of a legacy JWT key, or null if the key is not a JWT. */
function jwtRole(key) {
  if (!/^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(key)) return null
  try {
    return JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString('utf8')).role ?? 'unknown'
  } catch {
    return 'unknown'
  }
}
const isSecretKey = (key) => key.startsWith('sb_secret_') || jwtRole(key) === 'service_role'
const describeKey = (key) =>
  key.startsWith('sb_publishable_')
    ? 'publishable key'
    : key.startsWith('sb_secret_')
      ? 'secret key'
      : jwtRole(key)
        ? `legacy JWT key (role: ${jwtRole(key)})`
        : 'unrecognised format'

const clientOptions = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }

// ---------------------------------------------------------------------------
console.log('\n1. Environment variables (.env.local)')
const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').trim().replace(/\/$/, '')
const publicKey = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim()
const secretKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim()
const salt = (process.env.IP_HASH_SALT ?? '').trim()

let configOk = true
if (!url) {
  fail('NEXT_PUBLIC_SUPABASE_URL', 'empty')
  configOk = false
} else if (!/^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/.test(url)) {
  warn('NEXT_PUBLIC_SUPABASE_URL', `unusual address (${url}); expected https://<project-ref>.supabase.co`)
} else {
  pass('NEXT_PUBLIC_SUPABASE_URL', url)
}

if (!publicKey) {
  fail('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'empty')
  configOk = false
} else if (isSecretKey(publicKey)) {
  fail(
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    'this is a SECRET key. It would be sent to every visitor. Replace it with the publishable key, and rotate the secret key in Supabase if this file was shared.',
  )
  configOk = false
} else if (publicKey.startsWith('sb_publishable_') || jwtRole(publicKey) === 'anon') {
  pass('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', describeKey(publicKey))
} else {
  warn('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', describeKey(publicKey))
}

if (!secretKey) {
  warn(
    'SUPABASE_SERVICE_ROLE_KEY',
    'empty: the visitor checks below still run, the server checks are skipped. The live site needs this key (in Vercel) to accept votes.',
  )
} else if (secretKey === publicKey) {
  fail('SUPABASE_SERVICE_ROLE_KEY', 'same value as the publishable key; paste the secret key here')
  configOk = false
} else if (isSecretKey(secretKey)) {
  pass('SUPABASE_SERVICE_ROLE_KEY', `${describeKey(secretKey)} (server only)`)
} else {
  fail('SUPABASE_SERVICE_ROLE_KEY', `${describeKey(secretKey)}; expected the secret key (sb_secret_…)`)
  configOk = false
}

const leaked = Object.entries(process.env).filter(([k, v]) => k.startsWith('NEXT_PUBLIC_') && v && isSecretKey(v.trim()))
if (leaked.length) {
  fail('No secret key in NEXT_PUBLIC_ variables', `found in ${leaked.map(([k]) => k).join(', ')}`)
  configOk = false
} else {
  pass('No secret key in NEXT_PUBLIC_ variables')
}

if (salt.length >= 32) pass('IP_HASH_SALT', 'set')
else info('IP_HASH_SALT', 'not set (optional): IP hashes use a key derived from the secret key')

if (!configOk) {
  console.log('\nNot connected: fix the FAIL lines above in .env.local, then run this again.\n')
  process.exit(1)
}

/** Sections 2-4. Returns false if Supabase could not be reached at all. */
async function connectedChecks() {
  // ---------------------------------------------------------------------------
  console.log('\n2. As a visitor (publishable key)')
  const visitor = createClient(url, publicKey, clientOptions)

  const settings = await visitor.from('competition_settings').select('*').eq('id', 1).maybeSingle()
  if (settings.error) {
    const msg = settings.error.message ?? String(settings.error)
    if (/fetch failed|ENOTFOUND|getaddrinfo|network/i.test(msg)) {
      fail('Reach Supabase', `cannot reach ${url} (${msg}). Check the URL and your internet connection.`)
    } else if (/does not exist|schema cache|relation/i.test(msg)) {
      fail('Database schema', `tables not found (${msg}). Run KCFA-database-setup.sql in the SQL Editor.`)
    } else if (/Invalid API key|JWT|apikey/i.test(msg)) {
      fail('Publishable key', `rejected by Supabase (${msg})`)
    } else {
      fail('Read competition settings', msg)
    }
    console.log('\nNot connected. Fix the line above and run this again.\n')
    return false
  }
  if (!settings.data) {
    fail('Competition settings row', 'missing; run KCFA-database-setup.sql')
  } else {
    pass('Connected to Supabase and read competition settings')
    const s = settings.data
    info(
      'Voting',
      `${s.voting_open ? 'OPEN' : 'closed'} · ₦${s.vote_price} per vote · results ${s.results_published ? 'published' : 'not published'}`,
    )
    if (Number(s.vote_price) !== 100) warn('Vote price', `₦${s.vote_price}, expected ₦100`)
  }

  const nominees = await visitor
    .from('contestants')
    .select('id, slug, name, total_votes')
    .eq('is_active', true)
    .order('sort_order')
  if (nominees.error) {
    fail('Read nominees', nominees.error.message)
  } else {
    const n = nominees.data.length
    ;(n === EXPECTED_NOMINEES ? pass : warn)('Active nominees visible', `${n}: ${nominees.data.map((c) => c.name).join(', ')}`)
    const votes = nominees.data.reduce((sum, c) => sum + Number(c.total_votes ?? 0), 0)
    info('Approved votes so far', String(votes))

    let accountsOk = true
    for (const c of nominees.data) {
      const acct = await visitor.rpc('get_contestant_payment_account', { p_contestant_id: c.id })
      const row = Array.isArray(acct.data) ? acct.data[0] : acct.data
      const want = c.slug === STRONGX_SLUG ? MONIEPOINT : OPAY
      if (acct.error || !row) {
        accountsOk = false
        fail(`Account shown for ${c.name}`, acct.error?.message ?? 'none (no active account assigned)')
      } else if (row.account_number !== want.number) {
        accountsOk = false
        fail(`Account shown for ${c.name}`, `${row.bank_name} ${row.account_number}, expected ${want.bank} ${want.number}`)
      }
    }
    if (accountsOk)
      pass(
        'Each nominee shows the right account',
        `StrongXMedia → ${MONIEPOINT.bank} ${MONIEPOINT.number}; others → ${OPAY.bank} ${OPAY.number}`,
      )
    if (!nominees.data.some((c) => c.slug === STRONGX_SLUG)) warn('StrongXMedia', 'not found among active nominees')

    // Visitors must not be able to write. No-op update: same sort order it already has.
    const first = nominees.data[0]
    if (first) {
      const current = await visitor.from('contestants').select('sort_order').eq('id', first.id).single()
      const attempt = await visitor
        .from('contestants')
        .update({ sort_order: current.data?.sort_order ?? 0 })
        .eq('id', first.id)
        .select('id')
      if (!attempt.error && attempt.data?.length)
        fail('Visitors cannot edit nominees', 'a visitor update was ACCEPTED; check RLS policies')
      else pass('Visitors cannot edit nominees')
    }
  }

  for (const table of ['payment_accounts', 'vote_transactions', 'approved_votes', 'admin_users', 'admin_audit_log']) {
    const r = await visitor.from(table).select('*').limit(1)
    if (!r.error && r.data?.length) fail(`Visitors cannot read ${table}`, 'rows were returned; check RLS')
    else pass(`Visitors cannot read ${table}`)
  }

  // ---------------------------------------------------------------------------
  console.log('\n3. Auth settings')
  try {
    const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: publicKey } })
    if (!res.ok) {
      warn('Read Auth settings', `HTTP ${res.status}`)
    } else {
      const auth = await res.json()
      if (auth.disable_signup) pass('Public sign-ups are switched off')
      else warn('Public sign-ups are ON', 'Authentication → Sign In / Providers → turn off "Allow new users to sign up"')
    }
  } catch (e) {
    warn('Read Auth settings', e.message)
  }

  // ---------------------------------------------------------------------------
  console.log('\n4. As the server (secret key)')
  if (!secretKey) {
    info('Skipped', 'no secret key in .env.local (payment accounts, storage buckets and admins not checked)')
    return true
  }
  const server = createClient(url, secretKey, clientOptions)

  const accounts = await server
    .from('payment_accounts')
    .select('id, bank_name, account_number, account_name, is_default, is_active')
  if (accounts.error) {
    fail('Read payment accounts with the secret key', accounts.error.message)
  } else {
    pass('Secret key accepted', `${accounts.data.length} payment account(s)`)
    const defaults = accounts.data.filter((a) => a.is_default)
    const def = defaults[0]
    if (defaults.length === 1 && def.account_number === OPAY.number && def.is_active)
      pass('Default account', `${def.bank_name} ${def.account_number} · ${def.account_name}`)
    else fail('Default account', defaults.length ? `${def.bank_name} ${def.account_number}` : 'none set')
    const mp = accounts.data.find((a) => a.account_number === MONIEPOINT.number)
    if (!mp) fail('Moniepoint account', 'missing')
    else if (!mp.is_active) fail('Moniepoint account', 'inactive')
    else {
      const sx = await server.from('contestants').select('payment_account_id').eq('slug', STRONGX_SLUG).maybeSingle()
      if (sx.data?.payment_account_id === mp.id) pass('StrongXMedia is assigned exclusively to Moniepoint')
      else fail('StrongXMedia assignment', sx.error?.message ?? 'not assigned to the Moniepoint account')
      const others = await server.from('contestants').select('name').eq('payment_account_id', mp.id).neq('slug', STRONGX_SLUG)
      if (others.data?.length)
        fail('Moniepoint used only by StrongXMedia', `also assigned to ${others.data.map((c) => c.name).join(', ')}`)
      else pass('Moniepoint used only by StrongXMedia')
    }
  }

  const poster = await server.from('contestants').select('poster_url').limit(1)
  if (poster.error) fail('Poster migration (20261213000000)', `${poster.error.message}; run the second migration`)
  else pass('Poster migration applied')

  for (const [bucket, shouldBePublic] of [
    ['receipts', false],
    ['contestant-photos', true],
  ]) {
    const b = await server.storage.getBucket(bucket)
    if (b.error || !b.data) fail(`Storage bucket "${bucket}"`, b.error?.message ?? 'missing')
    else if (b.data.public !== shouldBePublic)
      fail(
        `Storage bucket "${bucket}"`,
        `is ${b.data.public ? 'public' : 'private'}; must be ${shouldBePublic ? 'public' : 'PRIVATE'}`,
      )
    else pass(`Storage bucket "${bucket}"`, shouldBePublic ? 'public' : 'private')
  }

  const admins = await server.from('admin_users').select('role, is_active')
  if (admins.error) fail('Read admin users', admins.error.message)
  else {
    const supers = admins.data.filter((a) => a.is_active && a.role === 'super_admin').length
    if (supers > 0) pass('Super admin exists', `${supers} active super admin(s), ${admins.data.length} admin account(s) in total`)
    else warn('No super admin yet', 'run: npm run create-admin -- --email <your e-mail> --name "<your name>"')
  }

  return true
}

// ---------------------------------------------------------------------------
// Let open network sockets close by themselves instead of calling
// process.exit() (which can crash Node on Windows while sockets close).
if (await connectedChecks()) {
  const failed = results.filter((r) => r === 'FAIL').length
  const warned = results.filter((r) => r === 'WARN').length
  const passed = results.filter((r) => r === 'PASS').length
  console.log(`\n${passed} passed, ${warned} warning(s), ${failed} failed`)
  console.log(
    failed
      ? 'Connection NOT ready: fix the FAIL lines above.\n'
      : secretKey
        ? 'Connected: the database is reachable and set up correctly.\n'
        : 'Connected with the public key: the database is reachable and what visitors see is correct. Server checks were skipped (no secret key).\n',
  )
  process.exitCode = failed ? 1 : 0
} else {
  process.exitCode = 1
}
