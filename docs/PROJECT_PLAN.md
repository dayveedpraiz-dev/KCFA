# APF – KCFA 2026 Online Voting Platform: Inspection and Plan

Prepared 13 December 2026. This is a planning document. No code has been changed.

---

## 1. Summary

**The project is not starting from zero.** `apf-kcfa-voting/` already holds a working Next.js 16 + Supabase voting platform. It covers the public site, a four-step vote flow, a live leaderboard, vote tracking and a full admin dashboard. It was built in two commits, and I checked its health:

| Check | Result |
| --- | --- |
| `npm run typecheck` | passes |
| `npm run lint` | passes |
| `npm run build` | passes (30 routes) |
| `npm run test:db` (real migration on in-memory Postgres) | **37 / 37 pass** |
| Supabase project connected | **No.** There is no `.env.local`, so the site shows a "not configured" notice. |

**Recommendation: keep this codebase and extend it.** It already uses the stack you asked for: Next.js, TypeScript, Tailwind, Supabase (Postgres, Auth, Storage) and Vercel. Rebuilding it would waste work that is tested and sound.

**What needs attention before launch:**

1. **A 7th nominee is missing.** The *Meelah Frame World* poster (OPay account) is in your uploads, but she is not in the database seed. The site has only 6 nominees.
2. **Some content was invented, which breaks your "do not invent" rule.** The seed puts nominees into two categories, *Frame Brand of the Year* and *Photography & Media Brand of the Year*, and gives each a template bio. The posters show neither categories nor bios. All of this must be confirmed by the client or removed.
3. **Votes made straight from the posters can't be counted.** The posters tell people to transfer ₦100 and put the nominee's name in the narration, without ever visiting the site. The admin can currently approve only website submissions, so there is no way to record these transfers.
4. **No competition dates exist anywhere.** That is correct: none were invented. The client must supply the opening and closing date and time.
5. **Some hardening gaps (section 10):** admins have no two-factor login, `voting_open` defaults to *true*, and nominee-photo uploads can hit Vercel's 4.5 MB request limit.

---

## 2. What exists today (reusable)

### Stack (installed versions)
- Next.js **16.5.1**: App Router, Server Components, Server Actions, `proxy.ts` (this version replaces `middleware.ts`), `cacheComponents`, Partial Prerendering. `AGENTS.md` warns that this version breaks older Next.js conventions. Read `node_modules/next/dist/docs/` before changing code.
- React 19.3, TypeScript 5, Tailwind CSS **4.3** (CSS-first `@theme` tokens in `globals.css`)
- `@supabase/ssr` + `@supabase/supabase-js`, `zod` 4, `lucide-react`, `sonner`
- `vercel.json` pins functions to `lhr1` (London), so the Supabase project should also be in London (`eu-west-2`).
- Tests: PGlite, an in-memory Postgres, runs the real migration with no Supabase needed.

### File structure
```
apf-kcfa-voting/
  src/app/(site)/        public pages: home, nominees, nominees/[slug], vote, vote/[slug],
                         track, leaderboard, how-to-vote, faq, terms, privacy
  src/app/admin/         login + (panel)/: overview, payments, payments/[id], contestants,
                         categories, accounts, results, settings, admins, audit, account
  src/app/admin/actions/ server actions (auth, payments, contestants, categories, accounts,
                         settings, admins, account)
  src/app/api/admin/export/  CSV export (admin only)
  src/components/        site/, vote/, admin/, ui/, brand/
  src/lib/               supabase clients (browser/server/service), auth, data access,
                         zod validation, formatting, content
  src/proxy.ts           redirects signed-out users away from /admin
  supabase/migrations/   one migration: schema, RLS, RPCs, triggers, buckets, realtime
  supabase/seed.sql      2 payment accounts, 2 categories, 6 nominees (0 votes)
  scripts/create-admin.mjs   bootstrap the first super admin
  tests/db/              37 database tests
../KCFA-database-setup.sql   migration + seed combined, for pasting into the Supabase SQL editor
```

### Reusable components and functionality (keep as-is)
| Area | What's there |
| --- | --- |
| Vote flow | `vote-flow.tsx`: quantity → pay → upload receipt → confirm. Quick amounts (1/5/10/50/100/500), copy-account button, unique `KCFA-XXXXXXXX` reference, receipt dropzone with in-browser image compression |
| Payment routing | `get_contestant_payment_account()` returns **only** the nominee's own account (StrongXMedia → Moniepoint; everyone else → OPay default). Visitors never see the account list. |
| Vote integrity | Votes change only inside `admin_approve_transaction()`. A trigger and column privileges block direct edits, even by admins or the service role. Approval locks the row and runs once. |
| Duplicate protection | A unique index on the normalised bank reference (rejected submissions excluded), plus unique system reference codes |
| Abuse throttling | At most 5 submissions per e-mail and 15 per hashed IP in 10 minutes. IPs are stored only as salted hashes. |
| Leaderboard | Supabase Realtime with a 30-second polling fallback. Top 3 highlighted, category filter. |
| Tracking | `check_vote_status()` needs reference **and** e-mail |
| Admin | Payments queue with the receipt (signed URL) beside the expected account; nominees, categories and accounts CRUD; results and CSV export; open/close voting; publish results; settings; admin users and roles; append-only audit log |
| Security | RLS on every table, private receipts bucket, service key in `server-only` modules, security headers, `noindex` on admin pages, CSV formula-injection guard |
| Design system | `ink` (near-black) / `gold` / `ember` tokens; fonts Anton (display), Cormorant Garamond, Manrope. These already match the poster look. |

---

## 3. Reference website study

**URL:** `acgfoundation1-beep.github.io/umic-season-10/` (UMIC Season 10, Action by Grace Foundation)

**How it is built:** a single static page on GitHub Pages, with about 2.5 KB of inline JavaScript. The 9 finalists are **hard-coded in the page script**: name, bank and account number. The "Live votes" figures come from a Cloudflare Worker endpoint (`/leaderboard`), polled every 15 seconds.

**Features**
- Header: event name, organiser, "₦100 per vote".
- "Meet our 9 finalists" grid: photo, number and name, **live vote count**, and **the finalist's own bank account** (Wema Bank or "Paystack-Titan"), plus a VOTE NOW button.
- Vote modal: "How many votes?", the total worked out at ₦100 each, the account details, a COPY ACCOUNT NUMBER button and a Close button.
- How to vote in 5 steps, and a disclaimer that payments are not verified automatically and count only once confirmed.
- Look: dark navy/purple background, gold headings, 3-column cards, Arial.

**Key insight: one account per finalist.** Each finalist has their own account number at Wema Bank or Titan. Those are the banks Paystack uses for *Dedicated Virtual Accounts*, so a transfer into a finalist's account most likely identifies the finalist automatically and is counted by a webhook. No receipt or narration is needed. This is an inference from the front end. I can't see their backend.

**Worth adopting:** a one-tap path from card to payment, a copy-account button (we already have one), live counts on cards (we have them), and a clear disclaimer.

**Weaknesses to avoid:** contestants hard-coded in client JavaScript; votes matched to contestants by **name string**, so a typo drops votes; no voter reference or tracking; no audit trail; no nominee pages, search or categories; little attention to accessibility.

Our platform already improves on all of these. The one thing it lacks is the reference site's **automatic** payment confirmation. See section 8.

---

## 4. Brand assets review

**APF logo:** a black geometric wordmark "APF". The "A" is drawn as a roof or peak with a **gold triangle** inside. Under it: "ARTISTRY, PIXELS & FRAMES", then "— APF COMMUNITY —". White background. It is already cut into `public/brand/apf-logo-full.png` and `apf-mark.png`.

**KCFA 2026 nominee posters (7 received)**
- Black background, **metallic gold 3D lettering** "KCFA / KOGI CREATIVE FRAME AWARD '26", a gold star trophy, **red label tags** (NOMINEE, BRAND NAME, VOTE, HOW TO VOTE), and the photo in a white frame with a curled corner.
- Palette: black, gold, signal red, white. The site's `ink`/`gold`/`ember` tokens are the right family. Keep them.

**Facts stated on the posters (the only nominee data we may use):**

| Brand name (poster) | Pay into | Narration example on poster | In seed? |
| --- | --- | --- | --- |
| Mary's Framework | OPay 8111234190, Omale Armstrong O. | "Mary" | yes |
| FavesImagery | OPay (same) | "FavesImagery" | yes |
| David's Frame Hub | OPay (same) | "David" | yes |
| Fave's Frame World | OPay (same) | "Fave" | yes |
| Sanky Photo | OPay (same) | "Sanky" | yes |
| StrongXMedia | **Moniepoint 9114644158, Solomon Ojonugwa David** | **"Armstrong"** ⚠ | yes |
| **Meelah Frame World** | OPay (same) | "Meelah" | **no, missing** |

Also stated: "₦100 per vote" and "You can vote as many times as you like".

**Not stated anywhere:** categories, bios, personal names, competition dates, prize details, WhatsApp or contact numbers.

⚠ The StrongXMedia poster gives "Armstrong" as its narration example, which looks like a copy-paste error from the OPay posters. The client should confirm it. It matters if admins match narrations.

---

## 5. Project architecture

```
                 Voter (mobile-first)                         Admin / Super admin
                        │                                            │
                        ▼                                            ▼
┌──────────────────────────── Vercel (Next.js 16, region lhr1) ────────────────────────────┐
│  Public pages (PPR/static + streamed data)     /admin pages (dynamic, noindex)           │
│  Server Actions: submitVote, trackVote         Server Actions: approve/reject, CRUD,     │
│                                                  record offline transfer (new)           │
│  proxy.ts → admin session gate                 /api/admin/export (CSV)                   │
│  [optional] /api/paystack/webhook (new)                                                   │
│     │ publishable key (RLS)        │ service-role key (server-only)                       │
└─────┼──────────────────────────────┼─────────────────────────────────────────────────────┘
      ▼                              ▼
┌──────────────────────────── Supabase (region eu-west-2) ─────────────────────────────────┐
│ Postgres + RLS: contestants, categories, payment_accounts, competition_settings,         │
│   vote_transactions, approved_votes (ledger), admin_users, admin_audit_log               │
│ SECURITY DEFINER RPCs: submit_vote_transaction, admin_approve/reject_transaction,        │
│   check_vote_status, admin_dashboard_stats, (new) admin_record_offline_transfer          │
│ Auth: admin e-mail/password (sign-ups disabled) + (new) TOTP MFA                         │
│ Storage: contestant-photos (public), receipts (private, signed URLs)                     │
│ Realtime: contestants.total_votes → live leaderboard                                     │
└──────────────────────────────────────────────────────────────────────────────────────────┘
      ▲ optional
      └── Paystack (checkout or dedicated virtual accounts) → signed webhook
```

**Principles (already in the code, and to keep):** the browser never sends an amount or a vote total. Every count comes from one approval function. Every admin write is audited. Visitors can read only what the public pages need.

---

## 6. Website page structure

Legend: ✅ exists · ✏️ change needed · 🆕 new

### Public
| Route | Status | Notes |
| --- | --- | --- |
| `/` Home | ✅✏️ | Hero, countdown (hidden until dates are set), featured nominees, how to vote, live top 3. Copy should mirror the poster. |
| `/nominees` | ✅✏️ | Grid + search. Category filter only if the client confirms categories. |
| `/nominees/[slug]` | ✅✏️ | Profile + share. Replace template bios with confirmed text, or show the brand name and photo only. |
| `/vote`, `/vote/[slug]` | ✅✏️ | Instructions should accept **either** the KCFA reference **or** the nominee name in the narration, to match the posters. |
| `/track` | ✅ | Status by reference + e-mail |
| `/leaderboard` | ✅✏️ | Optional "hide totals" mode for the final hours (client decision) |
| `/how-to-vote`, `/faq` | ✅✏️ | Line up with the poster wording. Add "I already paid from the poster: what now?" |
| `/terms`, `/privacy` | ✅ | NDPA 2023-style templates. Need a legal review. |
| 404 / error pages | ✅ | |

### Admin (`/admin`)
| Route | Status | Notes |
| --- | --- | --- |
| `/admin/login` | ✅✏️ | Add a TOTP second-factor step |
| Overview | ✅ | Pending, approved, revenue, 14-day chart, oldest pending |
| Payments queue + detail | ✅✏️ | Add a source badge (website / offline / Paystack) |
| 🆕 **Record offline transfer** | 🆕 | For poster-driven transfers: nominee (or narration-alias lookup), amount, bank reference, sender name, date and account. Votes = amount ÷ price; any remainder is flagged. |
| Contestants, Categories, Accounts | ✅ | Add Meelah through the UI or the seed |
| Results / voting window / publish | ✅ | |
| Settings, Admins, Audit, My account | ✅✏️ | Add MFA enrolment under My account |
| 🆕 (optional) Statement reconciliation | 🆕 | Paste or upload an OPay/Moniepoint statement export, auto-match it to pending items, and confirm each match by hand. |

---

## 7. Database design

### Existing tables (keep)
| Table | Purpose | Key constraints |
| --- | --- | --- |
| `admin_users` | Maps `auth.users` to the `admin` / `super_admin` role | Last super admin can't be removed (trigger) |
| `categories` | Optional grouping | unique slug, `sort_order` |
| `payment_accounts` | Bank accounts (OPay default, Moniepoint) | single default (partial unique index), unique bank+number, default can't be deleted |
| `contestants` | Nominees | `total_votes` changeable only by the approval RPC; FK to category and account |
| `competition_settings` | Single row: price, min/max votes, window, publish flag, contacts | `id = 1` |
| `vote_transactions` | One per payment claim | `amount = qty × unit_price`; unique live bank reference; status state machine; snapshot of the paid-to account |
| `approved_votes` | Append-only ledger, one row per approval | unique `transaction_id`, so a payment can't be counted twice |
| `admin_audit_log` | Append-only actor/action log | |

### Proposed changes (new migration; never edit the existing one)
```sql
-- 1. Where a vote came from
alter table vote_transactions
  add column source text not null default 'website'
    check (source in ('website','offline_transfer','paystack')),
  add column narration text check (char_length(narration) <= 140),
  add column paid_at timestamptz;              -- the bank's transfer time, when known
-- receipt_path / voter_email become nullable ONLY when source <> 'website'
-- (enforced by a CHECK constraint, not by dropping NOT NULL blindly)

-- 2. Narration matching for poster transfers
alter table contestants add column narration_aliases text[] not null default '{}';
-- e.g. Mary's Framework → {'mary'}. Values come ONLY from the posters or the client.

-- 3. Launch safety
alter table competition_settings alter column voting_open set default false;
alter table competition_settings add column show_vote_counts boolean not null default true;

-- 4. Only if Paystack is chosen
create table payment_events (            -- webhook idempotency + raw evidence
  id            bigint generated always as identity primary key,
  provider      text not null default 'paystack',
  event_id      text not null unique,     -- the provider's reference
  event_type    text not null,
  payload       jsonb not null,
  received_at   timestamptz not null default now(),
  processed_at  timestamptz,
  transaction_id uuid references vote_transactions(id)
);
-- plus contestants.paystack_dva_number (if dedicated virtual accounts are used)
```

**New RPC:** `admin_record_offline_transfer(contestant, amount, bank_reference, sender_name, narration, account, paid_at, note)`. It works like this:
- it is admin-only, inserts the row as `source = 'offline_transfer'`, and approves it in the same transaction through the same approval path;
- it shares the **same unique bank-reference index**, so a transfer recorded offline can't also be claimed through the website, and the other way round;
- it is fully audited.

**Seed changes:**
- add Meelah Frame World (OPay);
- remove or blank the invented categories and bios until the client confirms them;
- add narration aliases taken from the posters.

---

## 8. Payment and voting workflow

### Current workflow (built, tested)
```
Voter picks nominee → quantity (min/max from settings) → total = qty × ₦100 (server-side)
→ site shows ONLY that nominee's account + a KCFA reference to put in the narration
→ voter transfers → enters name, e-mail, bank reference, uploads receipt
→ status PENDING (0 votes added)
→ admin opens receipt beside the expected account, checks the real bank statement
   ├─ Approve → votes added once (ledger + audit) → leaderboard updates live
   └─ Reject (with reason) → voter sees reason on /track
```

### Gap: poster-only voters
Many people will follow the poster: transfer, type "Mary" in the narration, and never visit the site. **New flow:** the admin reads the OPay or Moniepoint statement, finds the transfer, and records it with "Record offline transfer". The votes are credited at once and the bank reference is locked against reuse.

### Payment options (client decision)

| | A. Manual bank transfer (current) | B. Paystack Checkout | C. Paystack dedicated account per nominee (like the reference) |
| --- | --- | --- | --- |
| Matches published posters | ✅ yes | ➖ adds a second path | ❌ new account numbers; posters would need reissuing |
| Verification | Manual, against the statement | Automatic (signed webhook + verify API) | Automatic (webhook on inflow) |
| Fees | None | Per-transaction Paystack fee | Paystack fee on inflows |
| Needs | Nothing new | A registered business on Paystack with KYC done | As B, **plus** Paystack approval for virtual accounts |
| Fake-receipt risk | Present (mitigated by the statement check) | None | None |
| Admin workload | High near the deadline | Low | Low |

Check current Paystack pricing and eligibility at the time of decision. I have not stated figures here because they change.

**Recommendation:** launch on **A**, the current flow, plus the offline-transfer feature. It is the only option consistent with posters already in circulation, and it needs no new accounts. Add **B** as an optional "Pay instantly" button **only if** APF has a verified Paystack business account. B shares the same tables, ledger and leaderboard: its webhook simply approves its own transaction. C would mean reissuing every poster, so it fits a *future* season better.

---

## 9. Admin dashboard plan

Most of this exists. The changes are marked.

1. **Overview:** pending count and oldest-pending age, approved votes, verified revenue **split by receiving account** (OPay vs Moniepoint) ✏️, 14-day chart, top nominees.
2. **Payments:** pending / approved / rejected tabs with search and a source filter ✏️. Detail view: receipt, expected account snapshot, duplicate-reference warning, approve/reject.
3. **Record offline transfer** 🆕: type a narration and it suggests nominees by alias; the vote count is calculated from the amount; it warns if the amount isn't a multiple of ₦100.
4. **Nominees / Categories:** existing CRUD, plus narration aliases ✏️.
5. **Bank accounts** (super admin): existing.
6. **Results:** rankings, CSV export, voting window, publish final results, "hide vote counts" toggle ✏️.
7. **Settings / Admins / Audit / My account:** existing, plus MFA enrolment ✏️.
8. **Roles:** reviewers (`admin`) vs `super_admin`. These exist already; review the matrix with the client.

**Operating rule for reviewers:** approve only what appears on the bank statement. Never approve on a receipt alone.

---

## 10. Risks and technical problems

### Security
| Risk | Status | Mitigation |
| --- | --- | --- |
| Forged receipt screenshots | Inherent to option A | Approve only against the statement (already the documented rule); option B removes the risk |
| Admin account takeover (approves fake votes) | ⚠ no MFA today | Add Supabase TOTP MFA and require `aal2` for admin RPCs; keep the audit log; keep few admins |
| Service-role key leak | OK | `server-only` modules; add a CI check that greps the client bundle for the key |
| Vote tampering via API | OK | RLS + column privileges + guard trigger (tested) |
| Double counting (same transfer claimed twice, or online + offline) | OK for website claims | Extend the unique bank-reference rule to offline and Paystack sources |
| Spam submissions | Partly | E-mail and IP throttles exist; add Vercel Firewall rate limits or Turnstile if abuse appears |
| Personal data (names, e-mails, receipts) | ✏️ | NDPA 2023: legal review of terms and privacy; delete receipts N days after results |
| Launching with voting open by mistake | ⚠ `voting_open` defaults to true | Default it to false; add a pre-launch checklist |

### Technical
| Problem | Mitigation |
| --- | --- |
| **Vercel request body limit (4.5 MB)**: nominee photos are allowed up to 5 MB through a server action, and receipt PDFs up to 4 MB | Cap photos at 4 MB or compress in the browser; or upload straight to Storage with signed upload URLs |
| **Supabase free tier**: projects pause after about a week of inactivity, with small storage and DB quotas | Use the Pro plan for the competition period, or at least keep the project active and watch usage |
| **Vercel Hobby plan is for non-commercial use**; a paid-vote event is likely commercial | Confirm, and probably use Vercel Pro |
| Region latency (Nigeria ↔ London) | Already co-located (`lhr1` + `eu-west-2`); pages are mostly prerendered |
| Realtime connection limits during peak traffic | 30-second polling fallback already exists |
| Next.js 16 conventions differ from older guides | Follow `node_modules/next/dist/docs/` (per `AGENTS.md`) |

### Operational
- **Deadline crunch:** a pending queue builds up and voters complain that votes are "missing". Roster several reviewers, show "pending verification" clearly on `/track`, and allow approvals after closing for transfers made before it.
- **Personal wallet limits:** OPay and Moniepoint accounts can have tier limits on daily inflows, and may flag very many small transfers. The client should check the tier of both accounts.
- **Mixed funds:** competition money is landing in personal accounts. Export the statements daily for reconciliation.
- **Poster inconsistencies:** StrongXMedia's narration example ("Armstrong") and the missing site link on posters. A QR code or short URL would help on any reissued posters.
- **Disputes:** keep the ledger, receipts and audit log until results are final and the dispute window has passed.

---

## 11. Component structure

```
components/
  brand/        Logo (full + mark)
  ui/           Button, primitives (Card, Badge, Input…), client (CopyButton, toasts)
  site/         SiteHeader, SiteChrome (announcement bar, footer, WhatsApp FAB),
                HomeSections (Hero, Countdown, HowItWorks, TopThree), NomineeCard,
                NomineeExplorer (search/filter), NomineeLiveStats, LiveLeaderboard,
                useLiveContestants (Realtime + polling), ShareButtons, PageHeader, Legal
  vote/         VoteFlow (4 steps), ReceiptDropzone (compress + validate), TrackForm
  admin/        AdminNav, ReviewPanel, ContestantForm, CategoryManager, AccountManager,
                SettingsForm, VotingControls, AdminUsers, AccountForm, ui
  NEW admin/    OfflineTransferForm, AliasEditor, MfaEnrol / MfaChallenge, SourceBadge
  NEW (opt.)    PaystackButton (site), ReconcileStatement (admin)
```

Data access stays in `lib/data/public.ts` and `lib/data/admin.ts`. Validation stays in `lib/validation.ts` (zod, shared by client and server). Mutations go through `app/admin/actions/*`, which call RPCs.

---

## 12. Development stages

| Stage | Work | Done when |
| --- | --- | --- |
| **0. Client inputs** | Confirm: the nominee list (incl. Meelah), categories (yes/no, names, assignment), bios, voting open/close date and time (WAT), payment option, WhatsApp/contact, social links, domain, Paystack status, StrongXMedia narration | Written confirmation received |
| **1. Content correction** | Add Meelah; remove invented categories and bios (or apply confirmed ones); poster-consistent how-to-vote and FAQ; `voting_open` default false | Seed matches the posters exactly; tests updated |
| **2. Offline transfers** | Migration (`source`, `narration`, aliases); `admin_record_offline_transfer` RPC; admin form; source badges; cross-source duplicate guard | New DB tests pass; an admin can record a poster transfer end-to-end |
| **3. Hardening** | Admin TOTP MFA; photo upload size fix; optional "hide counts"; receipt-retention job; bundle secret check | Security tests pass |
| **4. (Optional) Paystack** | Checkout init (server), signed webhook with verification, `payment_events` idempotency, auto-approve | Test-mode payments credit votes exactly once, including repeated webhooks |
| **5. Infrastructure** | Supabase project (London), migration + seed, disable sign-ups, storage check, env vars, first super admin, Vercel project + domain, Supabase Site URL | Production URL live with voting **closed** |
| **6. QA and UAT** | Full test plan (section 13); a real ₦100 transfer to each account; admin training | Client sign-off |
| **7. Launch and operations** | Open voting; daily reconciliation; monitor logs; close; clear the pending queue; export; publish results; retention clean-up | Results published, records archived |

---

## 13. Testing strategy

1. **Database (existing, extend):** `npm run test:db` runs the real migration on PGlite. 37 tests cover RLS, pricing, account routing, duplicates, approve-once, locking, audit and storage privacy. Add tests for offline transfers, cross-source duplicates, aliases, MFA-gated RPCs and Paystack idempotency.
2. **Static checks on every push:** `typecheck`, `lint` and `build` in GitHub Actions, plus a grep of `.next/static` for the service key.
3. **Unit tests (add Vitest):** zod schemas, price and vote calculation, the reference-code format, the formatting helpers, CSV escaping.
4. **End-to-end (add Playwright):** on a phone-size viewport, the vote flow with receipt upload → `/track` shows pending → admin approves → leaderboard updates. Also reject with a reason, voting closed, and results published.
5. **Security tests:** with the publishable key against the REST API, try to read `payment_accounts`, `vote_transactions` and `receipts`, and try to update `total_votes`. All must fail. Check the security headers, and that `/admin` redirects when signed out.
6. **Devices:** low-end Android Chrome, iOS Safari, and slow 3G throttling (most voters are on mobile data).
7. **Accessibility and performance:** Lighthouse and axe on home, nominees, vote and leaderboard.
8. **Load (light):** a k6 burst on the submission action and the leaderboard page to simulate the final hour.
9. **UAT with the client:** real ₦100 transfers into OPay and Moniepoint, one through the website and one poster-style; the client's admins approve them; then check totals, CSV and the audit log.

---

## 14. Decisions and information needed from the client

1. **Payment option:** A (manual, current), A + B (add Paystack), or C (virtual account per nominee).
2. **Meelah Frame World:** confirm her as the 7th nominee.
3. **Categories:** do they exist? If yes, which, and which nominee belongs to each? If no, the site shows a single list.
4. **Nominee bios or descriptions:** supply them, or the site shows brand name + photo only.
5. **Voting start and end** (date and time, WAT), and whether totals stay visible until the end.
6. **Contacts:** WhatsApp number, e-mail, social links, domain name.
7. **StrongXMedia narration:** is "Armstrong" on the poster correct?
8. **Admin team:** who reviews payments, and who is super admin.
9. **Hosting plans:** budget for Supabase Pro and Vercel Pro during the competition.
