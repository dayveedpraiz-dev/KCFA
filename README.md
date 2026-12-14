# KCFA 2026 – Online Voting Platform

The voting website for **KCFA – Kogi Creative Frame Award 2026**, presented by **Artistry, Pixels & Frames (APF Community)**.

Voters pay **₦100 per vote** by direct bank transfer, upload their receipt, and an administrator checks the transfer against the bank statement before any vote is counted. The public leaderboard only ever shows approved votes.

> **Status: the backend is not connected yet.** The code, database schema, security rules and admin tools are complete, but no Supabase project has been linked. Until you add your own Supabase credentials (see [Setup](#setup)), the public pages show a "not configured" notice instead of nominees, and nothing can be submitted. No vote totals, payments or confirmations are faked anywhere.

---

## What's included

**Public site**
- Home: hero with the nominees' official posters, countdown to the close of voting (once dates are set), nominees, how to vote, live top 3 (once votes exist), calls to action.
- Nominees: grid with search and category filter, plus a profile page for each nominee with their official poster and a share button.
- Voting: four steps (choose quantity → pay → upload receipt → confirm). The total is calculated on the server, invalid or zero quantities are refused, the voter must type the amount they transferred (it must equal the total), and each submission gets a unique reference code.
- About APF and Contact pages. Facts the organisers have not supplied yet (categories, bios, dates, contact details) show clearly labelled placeholders such as "Category to be announced"; nothing is invented.
- Track my vote: voters check the status of a payment with their reference code and e-mail.
- Leaderboard: updates live (Supabase Realtime, with a 30-second fallback). The top 3 are highlighted and the view can be filtered by category.
- How to vote, FAQ, voting terms and privacy policy pages, a WhatsApp help button, and notices when voting is closed or results are published.
- Brand palette: black #050505, gold #D4AF37 / deep gold #A77B19, white, red #E50914.
- Responsive on phones, tablets and desktops (checked at 375, 768, 1024 and 1440 px), with loading, empty, 404 and error states and toast messages.

**Admin dashboard** (`/admin`)
- Overview: pending payments, approved votes, verified revenue, nominee and payment counts, a 14-day chart of approvals, the top nominees, the oldest payments waiting for review and the most recent transactions.
- Payments: pending / approved / rejected queues with search.
  - Each payment opens with its receipt (private, behind a signed link) next to the account it was paid into.
  - Approve, or reject with a reason.
  - Duplicate bank references are flagged.
- Nominees: add, edit and remove nominees with their brand name, optional personal name, photo and official poster; mark them featured, hide them, and (super admin) assign each one a payment account. Images are downscaled in the browser before upload.
- Categories: add, edit, reorder and remove categories.
- Bank accounts (super admin): manage the accounts, choose the default, see which nominees each account serves, and choose which nominee pays into which account.
- Results: rankings overall and per category; CSV export of the leaderboard and of approved transactions; open or close voting and set its dates; publish final results.
- Settings (super admin): competition name, tagline and announcement bar, vote price, minimum and maximum votes per payment, WhatsApp and contact details, social links.
- Administrators (super admin): add admins with a temporary password, change roles, suspend or remove admins.
- Audit log: every approval, rejection and change to a nominee, account, setting or admin, with who made it and when.
- My account: each admin's profile and password change.

## How a vote works

1. The voter picks a nominee and a number of votes. The total is quantity × vote price.
2. The page shows **only the bank account assigned to that nominee**:
   - **StrongXMedia:** Moniepoint · 9114644158 · Solomon Ojonugwa David
   - **Every other nominee:** OPay · 8111234190 · Omale Armstrong O. (the default account)

   The server works out which account to show. Visitors never see the full list of accounts, and no page ever shows both.
3. The voter transfers the money (narration: their KCFA reference code, or the nominee's name if the bank app refuses it), then enters their name, e-mail, the bank's transaction reference and **the amount transferred**, and uploads a screenshot or PDF of the receipt. The server refuses the submission if the amount is not exactly quantity × the current price.
4. The submission is saved as **pending**, together with a snapshot of the account it was meant for. **Submitting adds no votes.**
5. An admin checks the transfer against that account's bank statement.
   - **Approve:** adds the votes exactly once.
   - **Reject:** adds nothing, and the voter sees the reason when they track the payment.

   A bank reference that has already been used is refused.
6. The leaderboard updates by itself.

## Tech stack

- **Next.js 16** (App Router, Server Components, Server Actions, `proxy.ts`), **React 19**, **TypeScript**
- **Tailwind CSS v4**, lucide icons, sonner toasts
- **Supabase**: Postgres with row-level security, Auth, Storage, Realtime
- **zod**: one set of validation rules shared by the browser and the server
- Built for **Vercel**

```
src/
  app/(site)/          public pages (home, nominees, vote, track, leaderboard, faq, terms, privacy)
  app/admin/           login, dashboard pages and server actions
  app/api/admin/export CSV export (admins only)
  components/          site, vote, admin and UI components
  lib/                 Supabase clients, auth checks, data access, validation
supabase/
  migrations/          schema, RLS policies, functions, triggers, storage buckets
  seed.sql             the two bank accounts and the seven official nominees (0 votes)
public/nominees, public/posters  nominee photos and official posters (from the supplied posters)
scripts/create-admin.mjs  creates the first super admin
scripts/dev-preview.mjs   local design preview without a database (see below)
tests/db/              database tests (run locally on PGlite)
docs/                  project plan and QA report
```

---

## Setup

You need **Node.js 20.9 or newer** and a free [Supabase](https://supabase.com) project.

**Step-by-step guide: [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md).** After filling in `.env.local`, run `npm run check:supabase` to confirm the connection really works.

### 1. Create the database

1. In Supabase, create a new project.
2. Open **SQL Editor**, paste the whole of **`KCFA-database-setup.sql`** (in the folder above this project) and run it once. It is the two migrations plus the seed in one file:
   - `supabase/migrations/20261212000000_init.sql`: tables, row-level security policies, functions, triggers, audit log, two storage buckets (public nominee photos, private receipts) and Realtime for the leaderboard.
   - `supabase/migrations/20261213000000_posters_and_safe_defaults.sql`: poster columns, column documentation, and voting closed by default.
   - `supabase/seed.sql`: the two bank accounts (OPay default; Moniepoint for StrongXMedia only) and the seven nominees from the posters, all with 0 votes and no category or bio.

   If you prefer, run the three files yourself in that order, or use the Supabase CLI (`supabase db push`, then the seed). **A project that already ran an earlier version** should run only the migrations it has not applied yet, then `seed.sql` (it is safe to re-run).
3. Voting starts **closed**. Open it from **Results → Voting window** when you are ready.

### 2. Lock down sign-ups

Go to **Authentication → Sign In / Providers** and turn off **Allow new users to sign up**. Admin accounts are only ever created by a super admin or by the script below. A self-registered user would have no access anyway, but there is no reason to allow it.

Optionally, turn on leaked-password protection under **Authentication → Passwords**.

### 3. Environment variables

Copy `.env.example` to `.env.local` and fill it in from **Project Settings → API / API Keys**:

| Variable | Where it's used | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | browser + server | Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | browser + server | Publishable key. Older projects can use `NEXT_PUBLIC_SUPABASE_ANON_KEY` instead. |
| `SUPABASE_SERVICE_ROLE_KEY` | **server only** | Secret / service-role key. Never give it a `NEXT_PUBLIC_` prefix and never commit it. |
| `NEXT_PUBLIC_SITE_URL` | server | Your public address, used for share links and metadata. On Vercel it falls back to the production domain. |
| `IP_HASH_SALT` | **server only**, optional | A long random string (32+ characters). Voter IPs are stored only as keyed hashes, for spotting abuse. If it is not set, the key is derived from `SUPABASE_SERVICE_ROLE_KEY`, which is equally private. |

### 4. Create the first super admin

```bash
npm install
npm run create-admin -- --email you@example.com --name "Your Name"
```

You'll be asked for a password, typed out of sight. The script reads `.env.local` and uses the service-role key, so run it only on your own computer.

- **Adding staff:** sign in as super admin and use **Administrators** in the dashboard.
- **Forgotten super-admin password:** run the script again with `--reset-password`.

### 5. Run it

```bash
npm run dev
```

The site runs at http://localhost:3000 and the dashboard at http://localhost:3000/admin.

## Deploying to Vercel

1. Push the project to GitHub and import it into Vercel. The framework is detected automatically, so leave the build settings at their defaults.
2. Add the five environment variables above under **Settings → Environment Variables**, for Production (and Preview, if you use it).
3. Deploy, then in Supabase go to **Authentication → URL Configuration** and set **Site URL** to your production domain.
4. Optionally, add a custom domain in Vercel and update `NEXT_PUBLIC_SITE_URL` to match.

## Running the competition

**Before voting opens**
- Check every nominee's brand name, photo and poster. Categories, bios and personal names were **not supplied**, so none were invented: add the categories under **Categories**, then set each nominee's category and bio. Until then the site says "Category to be announced" and "Biography not yet supplied".
- Under **Bank accounts**, check that StrongXMedia shows Moniepoint and everyone else uses the OPay default.
- Under **Settings**, set the WhatsApp number, contact details and social links. The WhatsApp button stays hidden until a number is set.
- Under **Results → Voting window**, set the closing date and time (West Africa Time) and switch on **Accept new votes**.
- Have a lawyer review the **Terms** and **Privacy** pages. They are sensible templates written with Nigeria's data-protection law (NDPA 2023) in mind, but they are not legal advice.

**While voting is open**
- Work through **Payments → Pending**. For each one, open the bank app for the account shown and look for a transfer with that bank reference and amount.
- Approve only what you can see on the statement. Reject with a clear reason, such as "No transfer found with this reference".

**At the close**
- Voting stops automatically at the closing time. You can also switch **Accept new votes** off by hand.
- Clear the pending queue. A payment made before the deadline can still be approved after it.
- Export the CSVs for your records, then click **Publish final results**. This locks approvals and new submissions and shows a "final results" banner across the site.

## Roles

| | Admin | Super admin |
| --- | :---: | :---: |
| Review, approve and reject payments | ✓ | ✓ |
| Manage nominees, photos and categories | ✓ | ✓ |
| View results, export CSV, audit log | ✓ | ✓ |
| Open/close voting, publish results | | ✓ |
| Bank accounts and nominee assignments | | ✓ |
| Competition settings | | ✓ |
| Add, suspend and remove admins | | ✓ |

The last active super admin can't be removed or demoted. The database enforces this.

## Security model

- **Vote totals are never taken from the browser.**
  - The browser sends only a quantity.
  - The server recalculates the amount from the price stored in the database.
  - `total_votes` can only change inside the database function that approves a payment. A trigger blocks direct edits, even by admins.
- **Approving is atomic and happens once.**
  - It locks the row, checks it is still pending, and adds the votes in the same transaction.
  - Approving twice, or approving a rejected payment, fails.
- **Duplicate references are blocked twice:**
  - the voter's bank reference is normalised and protected by a unique index that ignores rejected payments;
  - the site's own reference codes are unique.
- **Row-level security is on every table.**
  - Visitors can read active nominees, categories and public settings, and nothing else.
  - They can't read bank accounts, transactions, other voters' details or the audit log.
  - Submissions and status checks go through database functions that return only what is needed.
- **Receipts are kept in a private bucket.**
  - Only the server uploads them, after checking the file signature and size: images or PDF, up to 4 MB (large photos are downscaled in the browser first).
  - Admins view them through short-lived signed links.
- **The service-role key stays on the server**, in `server-only` modules, and is never sent to the browser.
- **Admin access is checked at every layer:**
  - `proxy.ts` redirects signed-out visitors;
  - every page and server action checks the session against `admin_users`;
  - the database checks again through RLS.
- **Abuse throttling:** at most 5 submissions per e-mail and 15 per hashed IP in 10 minutes.
- **Other protections:**
  - security headers (HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`), and the dashboard is marked `noindex`;
  - exported CSV cells are guarded against spreadsheet formula injection.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check |
| `npm run dev:preview` | **Local design preview only.** Runs `next dev` with the seven nominees from built-in fixtures (0 votes) so the design can be reviewed without a database. Add `-- sample-votes` for invented vote numbers to test the leaderboard layout. A red banner marks every page; submitting is disabled; it cannot run in production (`NODE_ENV` must be `development` and Supabase must be unset). |
| `npm run test:db` | Runs the database tests: all migrations and the seed loaded into an in-memory Postgres (PGlite), no Supabase needed. Covers RLS, approval, duplicate references, account separation (incl. StrongXMedia), locking, the voting window, nominee CRUD, storage policies and auditing. Set `KCFA_DB_SETUP_FILE=../KCFA-database-setup.sql` to test the combined setup file instead. |
| `npm run create-admin -- --email … [--name …] [--role admin] [--reset-password]` | Create or promote an admin, or reset their password |
| `npm run check:supabase` | Read-only connection check: key types (and no secret key in a public variable), database reachable, 7 nominees, correct bank account per nominee, private tables hidden from visitors, sign-ups off, receipts bucket private, admin exists. Without the secret key it runs only the visitor checks and says which server checks were skipped. Never prints keys. |
| `npm run setup:supabase` | Saves the Project URL and secret key into `.env.local` from a terminal prompt (the secret key is typed hidden and never shown), refuses the wrong kind of key, then runs `check:supabase`. Avoids editing `.env.local` by hand. |

## Limits of this version

- **Payment checking is manual.** This version uses direct bank transfers as requested, with no Paystack or Flutterwave. Nothing reads the bank statements automatically, so an admin must check each transfer.
- **No e-mails to voters.** They follow their payment on the **Track my vote** page using their reference code.
- **No two-factor sign-in for admins.** Use strong, unique passwords; Supabase Auth applies its own sign-in rate limits.
- **Poster narration:** the StrongXMedia poster shows the correct Moniepoint account, but its narration example reads "(Armstrong)", the first name of the OPay account holder, apparently copied from another poster. The website tells voters to type their KCFA reference code (or the nominee's name) instead; the organisers may want to correct the poster.
- **Admin passwords:** an admin changes their own password under **My account**. If an admin forgets theirs, the technical owner resets it with `npm run create-admin -- --email … --reset-password`.
