# KCFA 2026 voting platform: QA and security report

Date: 13 December 2026. Covers the code in this folder as it stands today; nothing has been deployed.

## Bottom line

| Area | Status |
| --- | --- |
| **Database connection** | **Not connected.** No Supabase project or `.env.local` exists, so nothing has been tested against a live Supabase database. The schema, RLS, functions and seed were tested in an embedded Postgres (PGlite) with Supabase auth and storage stubs. |
| **Authentication** | **Code reviewed, not tested live.** Every admin page and server action checks the session against `admin_users`; there is no public sign-up page. Signing in, sessions and sign-out need a real Supabase project to test. |
| **Payment workflow** | **Database logic tested and passing** (server-side amount, account assignment incl. StrongXMedia, unique references, single atomic approval, rejection adds nothing, voting window). **End-to-end in the browser not tested**: submitting a receipt and approving it from the dashboard needs Supabase Storage and Auth. |
| **Deployment readiness** | **Not ready to publish.** Code, build and local tests pass, but the critical live tests below (real submission, upload, approval, auth) have not run. Do not publish until they pass. |

## Totals (automated checks)

| Suite | Tests | Passed | Failed |
| --- | ---: | ---: | ---: |
| Database tests (`npm run test:db`: all migrations + seed, seed applied twice) | 48 | 48 | 0 |
| Same 48 tests against the one-file `KCFA-database-setup.sql` | 48 | 48 | 0 |
| Typecheck, lint, production build (32 routes) | 3 | 3 | 0 |
| Security checks (listed below) | 8 | 8 | 0 |
| Production-build smoke test without a database (16 URLs) | 16 | 16 | 0 |
| **Total** | **123** | **123** | **0** |

Plus manual layout checks in the browser at 375, 768, 1024 and 1440 px (listed below). All pass after the fixes listed under "Errors found and fixed".

## What the database tests cover (48)

- Seed: exactly the seven poster nominees, in order, all at 0 votes. No categories, bios, descriptions, personal names or transactions are invented. Every nominee has a photo and poster path. The seed is safe to re-run.
- Voting starts closed at ₦100 per vote with no dates; submissions are refused with `VOTING_CLOSED`. A regular admin cannot open voting; a super admin can, and can close and reopen it.
- Payment accounts:
  - StrongXMedia resolves to Moniepoint 9114644158 and never OPay.
  - Every other nominee (Meelah Frame World included) resolves to OPay 8111234190 and never Moniepoint.
  - The assignment is a foreign key, not text matching. Reassigning, and changing the default, work.
- Amounts: computed in the database from the stored price. A wrong expected amount, zero or negative quantities and over-limit quantities are refused.
- References: duplicate bank references are refused (normalised, ignoring rejected payments). Site reference codes are unique.
- Approval:
  - Atomic, one time only; approving twice fails, and approving a rejected payment fails.
  - Records who approved it and when.
  - One ledger row per payment (unique), and the ledger total equals the nominee total.
- Rejection adds no votes.
- `total_votes` cannot be edited directly, even by an admin. Inserting a nominee with votes is refused.
- Nominee lifecycle: create, update and deactivate. Hidden nominees are invisible to visitors and cannot receive submissions. A nominee with payments cannot be deleted.
- RLS:
  - Visitors and non-admin accounts cannot read transactions, accounts, the audit log or stats.
  - They cannot edit nominees, approve or reject, or change a status.
  - Receipt files are readable only by admins.
- Audit log entries for admin actions; rate limiting per e-mail and per hashed IP.

## Security checks (8)

1. The production client bundle (`.next/static`) contains no service-role key, `SUPABASE_SERVICE_ROLE_KEY`, `IP_HASH_SALT` or preview fixtures. One match, `sb_secret_`, is the Supabase library's key-prefix check, not a key.
2. No client component imports the service client, the admin data layer or the preview fixtures. These modules are marked `server-only`.
3. The only `NEXT_PUBLIC_` variables are the Supabase URL, the publishable/anon key and the site URL.
4. All 19 admin server actions call `authorizeAdmin` (super-admin-only actions check the role). Sign-in and sign-out are the only exceptions.
5. Every dashboard page sits under a layout that calls `requireAdminPage`. `proxy.ts` also redirects signed-out visitors, and the database enforces RLS again.
6. There is no public registration page or `signUp` call. Admins are created only by a super admin or by `npm run create-admin`.
7. The CSV export API refuses requests without an admin session. Without a database it returns 503.
8. `.env*` files are git-ignored (except `.env.example`). No secrets are committed.

Also confirmed:
- Security headers are set: HSTS, `X-Frame-Options: DENY`, `Referrer-Policy`, `nosniff`.
- Upload limits are consistent: 4 MB in the app, 5 MB request limit for server actions, 5 MB bucket limit, and under Vercel's 4.5 MB body cap.
- Files are checked by their signature, not their extension.

## Production-build smoke test (16 URLs, no database configured)

- `/`, nominees, a nominee profile, a vote page, leaderboard, about, contact, FAQ, how to vote, terms, privacy, track and admin login all return 200.
- They show "Voting platform not connected yet". No bank account numbers, invented nominees or preview banner appear.
- `/admin` redirects to the login page (307), and `/api/admin/export` returns 503.

## Manual browser checks (design preview, local only)

- **No horizontal overflow at 375 px** on all 13 public pages: home, nominees, profile, vote, leaderboard, about, contact, FAQ, how to vote, terms, privacy, track and 404.
- **Header and menu:**
  - Desktop navigation at 1024 and 1440 px.
  - The mobile menu opens at full height and closes with Escape.
- **Home hero:** the poster deck and its auto-advance, on desktop and mobile.
- **Nominee profile** on mobile and desktop: poster, labelled category and bio placeholders, live stats (share shows "—" before any votes).
- **StrongXMedia vote flow:** shows only Moniepoint / Solomon Ojonugwa David, the narration instruction, and the "Amount transferred" field.
- **Leaderboard** with sample numbers, on desktop and mobile: podium, rows, and zero-vote rows with an empty bar.
- **About and Contact pages** with "To be supplied" placeholders.

## Errors found and fixed

1. **DB test assertion.** The test expected different foreign-key error text; the assertion was corrected and the suite rerun (48/48).
2. **Poster deck.** The front poster flashed dark on each advance because the image was remounted. Each card now keeps a stable image.
3. **Header at 1024 px.** "Home" overlapped the logo. It was removed from the desktop navigation (the logo links home) and the spacing tightened.
4. **Mobile menu.** It opened with zero height because the header's blur made it the menu's containing block. The menu is now a sibling positioned under the header, and Escape closes it.
5. **Hero trophy image.** It showed a rectangle edge. The hero now uses the official posters; the fallback blends the trophy into the background.
6. **"0%" share.** Nominee pages showed "0%" share before any votes; they now show "—".
7. **Zero-vote bars.** Nominees with 0 votes showed a 2% leaderboard bar; it is now empty.
8. **One-file database script.** It was out of date: it lacked the second migration and contained the first seed's invented categories. It was regenerated, and the full suite now runs against it.
9. **README.** It described six nominees, starter categories and 5 MB receipts. It was updated.

## Remaining issues and tests still to run

**Blocking (must pass before publishing): needs a Supabase project and your credentials**
1. Create the project and run `KCFA-database-setup.sql`. Add the environment variables, then create the first super admin with `npm run create-admin`. Follow [SUPABASE_SETUP.md](SUPABASE_SETUP.md), then confirm with `npm run check:supabase` (0 failed). The checker itself was tested against a fake Supabase server (correct setup, wrong StrongXMedia account, public receipts bucket, open RLS, sign-ups on, no admin) and against bad configs (empty, secret key in the public variable, unreachable URL), but not yet against a real project.
2. Admin auth: sign in, check that a non-admin account is refused, sign out, and confirm an expired session sends you to the login page.
3. Real vote submission with a receipt upload, for StrongXMedia (Moniepoint) and for one OPay nominee. Then:
   - check the reference code, the Track page and the pending queue;
   - try a duplicate bank reference and a wrong amount, and confirm both are refused.
4. Approve one payment from the dashboard and confirm the leaderboard updates live. Reject another and confirm no votes are added. Clicking approve twice must not double-count.
5. Close voting, confirm new submissions are refused, then reopen. Publish results.
6. Nominee photo and poster upload, plus the CSV exports.

**Organiser input needed (placeholders until supplied)**
- Categories, nominee bios, voting dates, WhatsApp number and contact details.
- StrongXMedia poster: its narration example reads "(Armstrong)". The account on the poster is correct.
- Legal review of the Terms and Privacy pages.

**Known limits**
- No two-factor sign-in for admins.
- Payment checking is manual by design, and voters get no e-mails.
- The HTTP status code of an unknown nominee page with a live database has not been checked; the "not found" page content was checked in the preview.
