// Database security & workflow tests for the KCFA voting schema.
// Runs the real migration + seed inside embedded Postgres (PGlite) with
// small stand-ins for Supabase's auth/storage schemas and roles.
//
//   npm run test:db

import { PGlite } from '@electric-sql/pglite'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const read = (p) => readFileSync(path.join(root, p), 'utf8')

const IDS = {
  opay: 'a1f0c2d4-0000-4000-8000-000000000001',
  moniepoint: 'a1f0c2d4-0000-4000-8000-000000000002',
  mary: 'd7b3f9e2-0000-4000-8000-000000000001',
  faves: 'd7b3f9e2-0000-4000-8000-000000000002',
  david: 'd7b3f9e2-0000-4000-8000-000000000003',
  strongx: 'd7b3f9e2-0000-4000-8000-000000000004',
  faveWorld: 'd7b3f9e2-0000-4000-8000-000000000005',
  sanky: 'd7b3f9e2-0000-4000-8000-000000000006',
  meelah: 'd7b3f9e2-0000-4000-8000-000000000007',
}
const USERS = {
  superAdmin: { sub: '11111111-1111-4111-8111-111111111111', email: 'super@apf.test' },
  admin: { sub: '22222222-2222-4222-8222-222222222222', email: 'admin@apf.test' },
  stranger: { sub: '33333333-3333-4333-8333-333333333333', email: 'stranger@apf.test' },
}

let passed = 0
let failed = 0
const results = []

async function test(name, fn) {
  try {
    await fn()
    passed++
    results.push(`  PASS  ${name}`)
  } catch (err) {
    failed++
    results.push(`  FAIL  ${name}\n        ${err?.message ?? err}`)
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

const db = new PGlite()

async function as(role, user, sql, params = []) {
  const claims = user ? JSON.stringify({ sub: user.sub, email: user.email, role }) : ''
  await db.query('reset role')
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [claims])
  await db.query(`set role ${role}`)
  try {
    return await db.query(sql, params)
  } finally {
    await db.query('reset role')
    await db.query(`select set_config('request.jwt.claims', '', false)`)
  }
}

async function expectError(promise, code) {
  try {
    await promise
  } catch (err) {
    const msg = String(err?.message ?? err)
    if (!msg.includes(code)) throw new Error(`expected error "${code}" but got "${msg}"`)
    return
  }
  throw new Error(`expected error "${code}" but the statement succeeded`)
}

let refCounter = 0
const newRef = () => 'KCFA-' + String(++refCounter).padStart(8, '0')

async function submit(over = {}) {
  const n = ++refCounter
  const p = {
    ref: 'KCFA-' + String(n).padStart(8, '0'),
    contestant: IDS.mary,
    qty: 5,
    expected: 500,
    name: 'Test Voter',
    email: `voter${n}@mail.test`,
    phone: '080' + String(n).padStart(8, '0'),
    sender: 'Test Voter',
    bankRef: `TRX${n}ABC`,
    path: `pending/${n}.jpg`,
    mime: 'image/jpeg',
    size: 1000,
    ip: `iphash-${n}`,
    ua: 'db-test',
    ...over,
  }
  const res = await as(
    'service_role',
    null,
    `select * from public.submit_vote_transaction($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
    [p.ref, p.contestant, p.qty, p.expected, p.name, p.email, p.phone, p.sender, p.bankRef, p.path, p.mime, p.size, p.ip, p.ua],
  )
  return res.rows[0]
}

const votesOf = async (id) =>
  Number((await db.query('select total_votes from public.contestants where id = $1', [id])).rows[0].total_votes)

const approve = (user, id, note = null) =>
  as('authenticated', user, 'select public.admin_approve_transaction($1, $2) as r', [id, note])
const reject = (user, id, reason) =>
  as('authenticated', user, 'select public.admin_reject_transaction($1, $2) as r', [id, reason])

// ---------------------------------------------------------------------------
console.log('Applying Supabase stubs, migrations and seed…')
await db.exec(read('tests/db/supabase-stub.sql'))
// KCFA_DB_SETUP_FILE=../KCFA-database-setup.sql runs the whole suite against
// the single combined file people paste into the Supabase SQL editor.
const combined = process.env.KCFA_DB_SETUP_FILE
if (combined) {
  console.log(`Using combined setup file ${combined}`)
  await db.exec(readFileSync(path.resolve(root, combined), 'utf8'))
} else {
  const migrations = readdirSync(path.join(root, 'supabase/migrations')).filter((f) => f.endsWith('.sql')).sort()
  for (const m of migrations) await db.exec(read(`supabase/migrations/${m}`))
  console.log(`  ${migrations.length} migrations: ${migrations.join(', ')}`)
  await db.exec(read('supabase/seed.sql'))
}
// Running the seed again must be harmless (it is documented as re-runnable).
await db.exec(read('supabase/seed.sql'))

for (const u of Object.values(USERS)) {
  await db.query('insert into auth.users (id, email) values ($1, $2)', [u.sub, u.email])
}
await db.query(`insert into public.admin_users (user_id, email, role) values ($1, $2, 'super_admin'), ($3, $4, 'admin')`, [
  USERS.superAdmin.sub, USERS.superAdmin.email, USERS.admin.sub, USERS.admin.email,
])

// ---------------------------------------------------------------------------
await test('seed: the 7 poster nominees, all active, all starting at 0 votes', async () => {
  const r = await as('anon', null, 'select name, total_votes from public.contestants order by sort_order')
  const names = r.rows.map((c) => c.name)
  const expected = ["David's Frame Hub", "Fave's Frame World", 'FavesImagery', "Mary's Framework", 'Meelah Frame World', 'Sanky Photo', 'StrongXMedia']
  assert(JSON.stringify(names) === JSON.stringify(expected), `got ${JSON.stringify(names)}`)
  assert(r.rows.every((c) => Number(c.total_votes) === 0), 'all vote totals must start at 0')
})

await test('seed: no invented data (no categories, bios, descriptions or personal names)', async () => {
  const cats = await db.query('select count(*)::int as n from public.categories')
  assert(cats.rows[0].n === 0, `expected no categories, found ${cats.rows[0].n}`)
  const r = await db.query('select count(*)::int as n from public.contestants where category_id is not null or bio is not null or short_description is not null or real_name is not null')
  assert(r.rows[0].n === 0, 'seeded nominees must not carry invented details')
  const tx = await db.query('select count(*)::int as n from public.vote_transactions')
  assert(tx.rows[0].n === 0, 'seed must not create transactions')
})

await test('seed: every nominee has its poster photo and official poster', async () => {
  const r = await db.query('select slug, photo_url, poster_url from public.contestants')
  for (const c of r.rows) {
    assert(c.photo_url === `/nominees/${c.slug}.jpg` && c.poster_url === `/posters/${c.slug}.jpg`, JSON.stringify(c))
  }
})

await test('settings: a new installation starts with voting CLOSED (₦100 per vote)', async () => {
  const s = (await as('anon', null, 'select voting_open, vote_price, voting_starts_at, voting_closes_at from public.competition_settings')).rows[0]
  assert(s.voting_open === false, 'voting must start closed')
  assert(s.vote_price === 100, `vote price should be 100, got ${s.vote_price}`)
  assert(s.voting_starts_at === null && s.voting_closes_at === null, 'no competition dates may be invented')
  await expectError(submit({ qty: 1, expected: 100 }), 'VOTING_CLOSED')
})

await test('settings: a regular admin cannot open voting; a super admin can', async () => {
  const r = await as('authenticated', USERS.admin, 'update public.competition_settings set voting_open = true returning id')
  assert(r.rows.length === 0, 'regular admin must not open voting')
  const ok = await as('authenticated', USERS.superAdmin, 'update public.competition_settings set voting_open = true returning voting_open')
  assert(ok.rows[0]?.voting_open === true, 'super admin should open voting')
})

await test('payment: StrongXMedia always resolves to the Moniepoint account', async () => {
  const r = await as('anon', null, 'select * from public.get_contestant_payment_account($1)', [IDS.strongx])
  assert(r.rows.length === 1, 'expected one account')
  const a = r.rows[0]
  assert(a.bank_name === 'Moniepoint' && a.account_number === '9114644158' && a.account_name === 'Solomon Ojonugwa David',
    `StrongXMedia got ${JSON.stringify(a)}`)
})

await test('payment: every other contestant resolves to the OPay account', async () => {
  for (const key of ['mary', 'faves', 'david', 'faveWorld', 'sanky', 'meelah']) {
    const r = await as('anon', null, 'select * from public.get_contestant_payment_account($1)', [IDS[key]])
    const a = r.rows[0]
    assert(a && a.bank_name === 'OPay' && a.account_number === '8111234190' && a.account_name === 'Omale Armstrong O.',
      `${key} got ${JSON.stringify(a)}`)
  }
})

await test('payment: a new contestant with no assignment gets the default OPay account', async () => {
  const r = await as('authenticated', USERS.admin,
    `insert into public.contestants (slug, name) values ('new-brand', 'New Brand') returning id`)
  const id = r.rows[0].id
  const acc = await as('anon', null, 'select * from public.get_contestant_payment_account($1)', [id])
  assert(acc.rows[0]?.bank_name === 'OPay', 'new contestant should use OPay')
  await db.query('delete from public.contestants where id = $1', [id])
})

await test('security: visitors cannot read payment accounts, transactions or audit log', async () => {
  await expectError(as('anon', null, 'select * from public.payment_accounts'), 'permission denied')
  await expectError(as('anon', null, 'select * from public.vote_transactions'), 'permission denied')
  await expectError(as('anon', null, 'select * from public.admin_audit_log'), 'permission denied')
})

await test('security: visitors cannot call submit_vote_transaction directly', async () => {
  await expectError(
    as('anon', null, `select * from public.submit_vote_transaction('KCFA-AAAAAAAA', $1, 1, 100, 'x', 'x@y.z', null, null, 'ABCD1234', 'p', 'image/png', 10, null, null)`, [IDS.mary]),
    'permission denied',
  )
})

await test('security: visitors cannot write contestants or votes', async () => {
  await expectError(as('anon', null, `update public.contestants set total_votes = 999`), 'permission denied')
  await expectError(as('anon', null, `insert into public.approved_votes (transaction_id, contestant_id, votes, amount) values (gen_random_uuid(), $1, 1, 100)`, [IDS.mary]), 'permission denied')
})

let pendingMary
await test('submit: valid submission is stored as pending with server-computed amount', async () => {
  pendingMary = await submit({ qty: 7, expected: 700 })
  assert(pendingMary.status === 'pending', 'status should be pending')
  assert(Number(pendingMary.amount) === 700, `amount should be 700, got ${pendingMary.amount}`)
  assert((await votesOf(IDS.mary)) === 0, 'pending payments must not add votes')
})

await test('submit: price examples 1→₦100, 5→₦500, 10→₦1,000, 50→₦5,000, 100→₦10,000', async () => {
  for (const [qty, amt] of [[1, 100], [5, 500], [10, 1000], [50, 5000], [100, 10000]]) {
    const r = await submit({ qty, expected: amt })
    assert(Number(r.amount) === amt, `${qty} votes should cost ${amt}, got ${r.amount}`)
  }
})

await test('submit: browser-supplied amount that does not match is rejected', async () => {
  await expectError(submit({ qty: 10, expected: 100 }), 'AMOUNT_MISMATCH')
})

await test('submit: zero, negative and over-limit quantities are rejected', async () => {
  await expectError(submit({ qty: 0, expected: 0 }), 'INVALID_QUANTITY')
  await expectError(submit({ qty: -5, expected: -500 }), 'INVALID_QUANTITY')
  await expectError(submit({ qty: 10001, expected: 1000100 }), 'INVALID_QUANTITY')
})

await test('submit: StrongXMedia submission snapshots the Moniepoint account', async () => {
  const r = await submit({ contestant: IDS.strongx, qty: 2, expected: 200 })
  const t = (await db.query('select payment_bank_name, payment_account_number from public.vote_transactions where id = $1', [r.id])).rows[0]
  assert(t.payment_bank_name === 'Moniepoint' && t.payment_account_number === '9114644158', JSON.stringify(t))
})

await test('submit: other contestants snapshot the OPay account', async () => {
  const r = await submit({ contestant: IDS.sanky, qty: 2, expected: 200 })
  const t = (await db.query('select payment_bank_name, payment_account_number from public.vote_transactions where id = $1', [r.id])).rows[0]
  assert(t.payment_bank_name === 'OPay' && t.payment_account_number === '8111234190', JSON.stringify(t))
})

await test('submit: the same bank reference cannot be used twice (even reformatted)', async () => {
  await submit({ bankRef: 'ab-12 34 56' })
  await expectError(submit({ bankRef: 'AB123456' }), 'DUPLICATE_BANK_REFERENCE')
  await expectError(submit({ bankRef: 'ab 12-34-56' }), 'DUPLICATE_BANK_REFERENCE')
})

await test('submit: the same system reference code cannot be reused', async () => {
  const ref = newRef()
  await submit({ ref })
  await expectError(submit({ ref }), 'DUPLICATE_REFERENCE')
})

await test('submit: e-mail throttling kicks in after 5 submissions in 10 minutes', async () => {
  for (let i = 0; i < 5; i++) await submit({ email: 'busy@mail.test' })
  await expectError(submit({ email: 'busy@mail.test' }), 'RATE_LIMITED')
})

await test('approve: strangers (logged-in non-admins) cannot approve or read payments', async () => {
  await expectError(approve(USERS.stranger, pendingMary.id), 'NOT_AUTHORIZED')
  const r = await as('authenticated', USERS.stranger, 'select count(*)::int as n from public.vote_transactions')
  assert(r.rows[0].n === 0, 'non-admins must see no transactions')
})

await test('approve: admin approval credits votes once, records ledger + audit', async () => {
  const before = await votesOf(IDS.mary)
  const r = await approve(USERS.admin, pendingMary.id, 'Matched OPay alert')
  assert(r.rows[0].r.status === 'approved', 'should be approved')
  assert((await votesOf(IDS.mary)) === before + 7, 'Mary should gain 7 votes')
  const ledger = await db.query('select votes from public.approved_votes where transaction_id = $1', [pendingMary.id])
  assert(ledger.rows.length === 1 && ledger.rows[0].votes === 7, 'ledger row missing')
  const audit = await db.query(`select actor_email from public.admin_audit_log where action = 'approve_payment' and entity_id = $1`, [pendingMary.id])
  assert(audit.rows[0]?.actor_email === USERS.admin.email, 'audit entry missing')
})

await test('approve: approving the same transaction twice is impossible', async () => {
  const before = await votesOf(IDS.mary)
  await expectError(approve(USERS.admin, pendingMary.id), 'ALREADY_REVIEWED')
  await expectError(approve(USERS.superAdmin, pendingMary.id), 'ALREADY_REVIEWED')
  assert((await votesOf(IDS.mary)) === before, 'votes must not change')
})

await test('reject: rejected payment adds no votes and cannot be approved later', async () => {
  const t = await submit({ contestant: IDS.david, qty: 9, expected: 900, bankRef: 'REJECT-ME-001' })
  await expectError(reject(USERS.admin, t.id, ''), 'REASON_REQUIRED')
  await reject(USERS.admin, t.id, 'Receipt amount does not match')
  assert((await votesOf(IDS.david)) === 0, 'David must still have 0 votes')
  await expectError(approve(USERS.admin, t.id), 'ALREADY_REVIEWED')
  const s = await as('anon', null, 'select * from public.check_vote_status($1, $2)', [t.reference_code, `voter${t.reference_code.slice(-8).replace(/^0+/, '')}@mail.test`])
  assert(s.rows[0]?.status === 'rejected' && s.rows[0]?.rejection_reason, 'voter should see rejection + reason')
})

await test('reject: a rejected bank reference can be resubmitted once, then is locked', async () => {
  await submit({ contestant: IDS.david, bankRef: 'REJECT-ME-001' })
  await expectError(submit({ contestant: IDS.david, bankRef: 'REJECTME001' }), 'DUPLICATE_BANK_REFERENCE')
})

await test('security: admins cannot edit vote totals directly (column privilege)', async () => {
  await expectError(as('authenticated', USERS.superAdmin, `update public.contestants set total_votes = 5000 where id = $1`, [IDS.sanky]), 'permission denied')
})

await test('security: even the service role cannot change vote totals outside approval', async () => {
  // The server role has no direct write access to nominees at all (see 20261215 migration).
  await expectError(as('service_role', null, `update public.contestants set total_votes = 5000 where id = $1`, [IDS.sanky]), 'permission denied')
  assert((await votesOf(IDS.sanky)) === 0, 'Sanky must still have 0')
})

await test('security: an admin cannot approve a payment they submitted themselves', async () => {
  const t = await submit({ email: USERS.admin.email })
  await expectError(approve(USERS.admin, t.id), 'SELF_APPROVAL_NOT_ALLOWED')
  await approve(USERS.superAdmin, t.id)
})

await test('accounts: regular admins cannot change account assignment or account details', async () => {
  await expectError(
    as('authenticated', USERS.admin, `update public.contestants set payment_account_id = $1 where id = $2`, [IDS.moniepoint, IDS.mary]),
    'ONLY_SUPER_ADMIN_CAN_ASSIGN_ACCOUNTS',
  )
  const r = await as('authenticated', USERS.admin, `update public.payment_accounts set account_number = '0000000000' returning id`)
  assert(r.rows.length === 0, 'regular admin must not update accounts')
  const opay = (await db.query('select account_number from public.payment_accounts where id = $1', [IDS.opay])).rows[0]
  assert(opay.account_number === '8111234190', 'OPay number changed!')
})

await test('accounts: an inactive assigned account never falls back to the default', async () => {
  await as('authenticated', USERS.superAdmin, 'update public.payment_accounts set is_active = false where id = $1', [IDS.moniepoint])
  const r = await as('anon', null, 'select * from public.get_contestant_payment_account($1)', [IDS.strongx])
  assert(r.rows.length === 0, 'StrongXMedia must NOT be shown the OPay account')
  await expectError(submit({ contestant: IDS.strongx }), 'NO_PAYMENT_ACCOUNT')
  await as('authenticated', USERS.superAdmin, 'update public.payment_accounts set is_active = true where id = $1', [IDS.moniepoint])
})

await test('accounts: the default account cannot be deactivated or deleted', async () => {
  await expectError(as('authenticated', USERS.superAdmin, 'update public.payment_accounts set is_active = false where id = $1', [IDS.opay]), 'default_account_must_be_active')
  await expectError(as('authenticated', USERS.superAdmin, 'delete from public.payment_accounts where id = $1', [IDS.opay]), 'CANNOT_DELETE_DEFAULT_ACCOUNT')
})

await test('accounts: super admin can switch the default account atomically', async () => {
  await as('authenticated', USERS.superAdmin, 'select public.admin_set_default_payment_account($1)', [IDS.moniepoint])
  let d = await db.query('select id from public.payment_accounts where is_default')
  assert(d.rows.length === 1 && d.rows[0].id === IDS.moniepoint, 'Moniepoint should be default')
  await as('authenticated', USERS.superAdmin, 'select public.admin_set_default_payment_account($1)', [IDS.opay])
  d = await db.query('select id from public.payment_accounts where is_default')
  assert(d.rows.length === 1 && d.rows[0].id === IDS.opay, 'OPay should be default again')
  await expectError(as('authenticated', USERS.admin, 'select public.admin_set_default_payment_account($1)', [IDS.moniepoint]), 'NOT_AUTHORIZED')
})

await test('settings: only super admins can close voting', async () => {
  const r = await as('authenticated', USERS.admin, 'update public.competition_settings set voting_open = false returning id')
  assert(r.rows.length === 0, 'regular admin must not change settings')
})

await test('voting closed: new submissions are refused', async () => {
  await as('authenticated', USERS.superAdmin, 'update public.competition_settings set voting_open = false')
  await expectError(submit(), 'VOTING_CLOSED')
  await as('authenticated', USERS.superAdmin, `update public.competition_settings set voting_open = true, voting_closes_at = now() - interval '1 minute'`)
  await expectError(submit(), 'VOTING_CLOSED')
  await as('authenticated', USERS.superAdmin, 'update public.competition_settings set voting_closes_at = null')
})

await test('leaderboard: ranking follows approved votes only', async () => {
  const s1 = await submit({ contestant: IDS.sanky, qty: 30, expected: 3000 })
  const s2 = await submit({ contestant: IDS.strongx, qty: 12, expected: 1200 })
  await submit({ contestant: IDS.faves, qty: 500, expected: 50000 }) // stays pending
  await approve(USERS.admin, s1.id)
  await approve(USERS.admin, s2.id)
  const r = await as('anon', null, 'select slug, total_votes from public.contestants where is_active order by total_votes desc, name')
  const order = r.rows.map((x) => `${x.slug}:${x.total_votes}`)
  assert(r.rows[0].slug === 'sanky-photo', `expected sanky first, got ${order.join(', ')}`)
  assert(Number(r.rows.find((x) => x.slug === 'favesimagery').total_votes) === 0, 'pending votes must not count')
})

await test('stats: dashboard numbers are consistent with the ledger', async () => {
  const r = await as('authenticated', USERS.admin, 'select public.admin_dashboard_stats() as s')
  const s = r.rows[0].s
  assert(s.ledger_consistent === true, 'ledger mismatch')
  assert(Number(s.pending_count) > 0 && Number(s.approved_count) >= 4 && Number(s.rejected_count) >= 1, JSON.stringify(s))
  await expectError(as('authenticated', USERS.stranger, 'select public.admin_dashboard_stats()'), 'NOT_AUTHORIZED')
})

await test('status lookup: requires the matching e-mail', async () => {
  const t = await submit({ email: 'lookup@mail.test' })
  const ok = await as('anon', null, 'select * from public.check_vote_status($1, $2)', [t.reference_code.toLowerCase(), 'LOOKUP@mail.test'])
  assert(ok.rows[0]?.status === 'pending', 'lookup should work (case-insensitive)')
  const bad = await as('anon', null, 'select * from public.check_vote_status($1, $2)', [t.reference_code, 'someone@else.test'])
  assert(bad.rows.length === 0, 'wrong e-mail must reveal nothing')
})

await test('results published: approvals and new submissions are locked', async () => {
  const t = await submit()
  await as('authenticated', USERS.superAdmin, 'update public.competition_settings set results_published = true')
  await expectError(approve(USERS.admin, t.id), 'RESULTS_PUBLISHED')
  await expectError(submit(), 'VOTING_CLOSED')
  await as('authenticated', USERS.superAdmin, 'update public.competition_settings set results_published = false')
})

await test('admins: the last super admin cannot be removed or demoted', async () => {
  await expectError(as('authenticated', USERS.superAdmin, `update public.admin_users set role = 'admin' where user_id = $1`, [USERS.superAdmin.sub]), 'LAST_SUPER_ADMIN')
  const r = await as('authenticated', USERS.admin, `update public.admin_users set role = 'super_admin' where user_id = $1 returning user_id`, [USERS.admin.sub])
  assert(r.rows.length === 0, 'regular admin must not promote themselves')
})

await test('audit: contestant and account edits are logged with the actor', async () => {
  await as('authenticated', USERS.admin, `update public.contestants set short_description = 'Updated by test' where id = $1`, [IDS.sanky])
  const a = await db.query(`select actor_email, details from public.admin_audit_log where entity_type = 'contestants' and entity_id = $1 order by id desc limit 1`, [IDS.sanky])
  assert(a.rows[0]?.actor_email === USERS.admin.email && a.rows[0].details.changes.short_description, 'contestant edit not audited')
  await expectError(as('authenticated', USERS.superAdmin, 'delete from public.admin_audit_log'), 'permission denied')
})

await test('storage: receipts bucket is private, photos bucket is public', async () => {
  const b = await db.query('select id, public from storage.buckets order by id')
  const m = Object.fromEntries(b.rows.map((x) => [x.id, x.public]))
  assert(m['receipts'] === false && m['contestant-photos'] === true, JSON.stringify(m))
})


await test('contestants: an admin can create, update and deactivate a nominee', async () => {
  const c = await as('authenticated', USERS.admin,
    `insert into public.contestants (slug, name, real_name, poster_url) values ('qa-brand', 'QA Brand', 'QA Person', '/posters/x.jpg') returning id, total_votes`)
  const id = c.rows[0].id
  assert(Number(c.rows[0].total_votes) === 0, 'new nominee starts at 0')
  await expectError(
    as('authenticated', USERS.admin, `insert into public.contestants (slug, name, total_votes) values ('qa-cheat', 'Cheat', 50)`),
    'permission denied',
  )
  const u = await as('authenticated', USERS.admin, `update public.contestants set name = 'QA Brand Renamed', bio = 'Bio' where id = $1 returning name`, [id])
  assert(u.rows[0]?.name === 'QA Brand Renamed', 'update failed')
  await as('authenticated', USERS.admin, 'update public.contestants set is_active = false where id = $1', [id])
  const seen = await as('anon', null, 'select id from public.contestants where id = $1', [id])
  assert(seen.rows.length === 0, 'visitors must not see an inactive nominee')
  const acc = await as('anon', null, 'select * from public.get_contestant_payment_account($1)', [id])
  assert(acc.rows.length === 0, 'an inactive nominee must not show payment details')
  await expectError(submit({ contestant: id }), 'CONTESTANT_NOT_FOUND')
  await as('authenticated', USERS.admin, 'delete from public.contestants where id = $1', [id])
})

await test('contestants: visitors and strangers cannot create or edit nominees', async () => {
  await expectError(as('anon', null, `insert into public.contestants (slug, name) values ('x-anon', 'X')`), 'permission denied')
  const r = await as('authenticated', USERS.stranger, `update public.contestants set name = 'Hacked' returning id`)
  assert(r.rows.length === 0, 'a logged-in non-admin must not edit nominees')
  const d = await as('authenticated', USERS.stranger, `delete from public.contestants returning id`)
  assert(d.rows.length === 0, 'a logged-in non-admin must not delete nominees')
})

await test('relationships: a nominee with payments cannot be deleted; the ledger matches totals', async () => {
  await expectError(as('authenticated', USERS.admin, 'delete from public.contestants where id = $1', [IDS.mary]), 'foreign key constraint')
  const sums = await db.query(`
    select c.id, c.total_votes, coalesce(sum(a.votes), 0) as ledger
      from public.contestants c left join public.approved_votes a on a.contestant_id = c.id
     group by c.id, c.total_votes`)
  for (const r of sums.rows) assert(Number(r.total_votes) === Number(r.ledger), `ledger mismatch for ${r.id}`)
  const orphan = await db.query(`
    select count(*)::int as n from public.approved_votes a
      join public.vote_transactions t on t.id = a.transaction_id
     where t.status <> 'approved' or t.contestant_id <> a.contestant_id or t.vote_quantity <> a.votes or t.amount <> a.amount`)
  assert(orphan.rows[0].n === 0, 'every ledger row must match an approved transaction exactly')
})

await test('approve: records who approved and when; one ledger row per payment (unique)', async () => {
  const t = await submit({ contestant: IDS.meelah, qty: 3, expected: 300 })
  await approve(USERS.superAdmin, t.id)
  const row = (await db.query('select status, reviewed_by, reviewed_at, approved_at from public.vote_transactions where id = $1', [t.id])).rows[0]
  assert(row.status === 'approved' && row.reviewed_by === USERS.superAdmin.sub && row.reviewed_at && row.approved_at, JSON.stringify(row))
  assert((await votesOf(IDS.meelah)) === 3, 'Meelah should have 3 votes')
  await expectError(
    db.query('insert into public.approved_votes (transaction_id, contestant_id, votes, amount) values ($1, $2, 3, 300)', [t.id, IDS.meelah]),
    'duplicate key',
  )
})

await test('voting window: closing stops submissions; a super admin can reopen', async () => {
  await as('authenticated', USERS.superAdmin, `update public.competition_settings set voting_closes_at = now() - interval '1 minute'`)
  await expectError(submit(), 'VOTING_CLOSED')
  const r = await as('authenticated', USERS.admin, `update public.competition_settings set voting_closes_at = now() + interval '1 day' returning id`)
  assert(r.rows.length === 0, 'regular admin must not reopen voting')
  await as('authenticated', USERS.superAdmin, `update public.competition_settings set voting_closes_at = now() + interval '1 day'`)
  const ok = await submit()
  assert(ok.status === 'pending', 'submissions should be accepted again after reopening')
  await as('authenticated', USERS.superAdmin, 'update public.competition_settings set voting_closes_at = null')
})

await test('storage: visitors and non-admins cannot read receipt files; admins can', async () => {
  await db.query(`insert into storage.objects (bucket_id, name) values ('receipts', 'qa/receipt.jpg')`)
  const anon = await as('anon', null, `select name from storage.objects where bucket_id = 'receipts'`)
  assert(anon.rows.length === 0, 'visitors must not list receipts')
  const stranger = await as('authenticated', USERS.stranger, `select name from storage.objects where bucket_id = 'receipts'`)
  assert(stranger.rows.length === 0, 'logged-in non-admins must not list receipts')
  const admin = await as('authenticated', USERS.admin, `select name from storage.objects where bucket_id = 'receipts'`)
  assert(admin.rows.length >= 1, 'admins should be able to read receipts')
  const up = await as('anon', null, `insert into storage.objects (bucket_id, name) values ('receipts', 'evil.jpg') returning id`).catch((e) => e)
  assert(up instanceof Error, 'visitors must not upload into the receipts bucket directly')
})

await test('security: visitors cannot approve, reject or read dashboard stats', async () => {
  const t = await submit()
  await expectError(as('anon', null, 'select public.admin_approve_transaction($1, null)', [t.id]), 'permission denied')
  await expectError(as('anon', null, `select public.admin_reject_transaction($1, 'no')`, [t.id]), 'permission denied')
  await expectError(as('anon', null, 'select public.admin_dashboard_stats()'), 'permission denied')
  await expectError(as('anon', null, `update public.vote_transactions set status = 'approved' where id = $1`, [t.id]), 'permission denied')
  await expectError(as('authenticated', USERS.stranger, `update public.vote_transactions set status = 'approved' where id = $1 returning id`, [t.id]), 'permission denied')
})

await test('server role: can read and save admins (one-time /admin/setup) and read nominees', async () => {
  const count = await as('service_role', null, `select count(*)::int as n from public.admin_users where role = 'super_admin' and is_active`)
  assert(count.rows[0].n >= 1, 'service role should see the existing super admin')
  const names = await as('service_role', null, `select name from public.contestants where id = $1`, [IDS.sanky])
  assert(names.rows.length === 1, 'service role should read a nominee name')
  await as('service_role', null, `update public.admin_users set full_name = full_name where user_id = $1`, [USERS.superAdmin.sub])
})

await test('server role: still cannot read payments or the audit log directly', async () => {
  await expectError(as('service_role', null, 'select id from public.vote_transactions limit 1'), 'permission denied')
  await expectError(as('service_role', null, 'select id from public.admin_audit_log limit 1'), 'permission denied')
})

await test('simple form: a vote with no e-mail and no bank reference is accepted as pending', async () => {
  const t = await submit({ email: null, bankRef: null, phone: '', name: 'Ada Okafor', sender: null })
  assert(t.status === 'pending', 'should be pending')
  const row = (await db.query('select voter_email, bank_reference, voter_phone, voter_name from public.vote_transactions where id = $1', [t.id])).rows[0]
  assert(row.voter_email === null && row.bank_reference === null && row.voter_phone === null, 'empty optional fields are stored as null')
  assert(row.voter_name === 'Ada Okafor', 'name kept')
})

await test('simple form: a bank reference, when given, is still checked and still unique', async () => {
  await submit({ bankRef: 'SAME-REF-9988' })
  await expectError(submit({ bankRef: 'same ref 9988', email: null }), 'DUPLICATE_BANK_REFERENCE')
  await expectError(submit({ bankRef: '--', email: null }), 'INVALID_BANK_REFERENCE')
})

await test('simple form: votes still count only after approval', async () => {
  const before = await votesOf(IDS.mary)
  const t = await submit({ email: null, bankRef: null })
  assert((await votesOf(IDS.mary)) === before, 'pending must not add votes')
  await approve(USERS.superAdmin, t.id)
  assert((await votesOf(IDS.mary)) === before + 5, 'approval adds exactly 5')
})

await test('tracking: visitors can look up a vote by its reference alone', async () => {
  const t = await submit({ email: null, bankRef: null })
  const ok = await as('anon', null, 'select * from public.track_vote($1)', [t.reference_code.toLowerCase()])
  assert(ok.rows.length === 1 && ok.rows[0].status === 'pending', 'should find the pending vote')
  assert(!('voter_name' in ok.rows[0]) && !('voter_phone' in ok.rows[0]), 'no personal details returned')
  const none = await as('anon', null, 'select * from public.track_vote($1)', ['KCFA-ZZZZZZZZ'])
  assert(none.rows.length === 0, 'unknown reference finds nothing')
})

await test('simple form: the phone number rate-limits repeated submissions', async () => {
  for (let i = 0; i < 5; i++) await submit({ email: null, bankRef: null, phone: '08011112222' })
  await expectError(submit({ email: null, bankRef: null, phone: '08011112222' }), 'RATE_LIMITED')
})

console.log(results.join('\n'))
console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
