# Connecting Supabase: step by step

About 15 minutes. You do the steps that need your Supabase account; keys go into a file on your computer, **never into a chat**.

> **Recommended:** do this first with a **test project** (for example `kcfa-2026-test`). The live tests create test payments and approve some of them, which adds votes. Once everything passes, repeat steps 1–6 with the real project (`kcfa-2026`) so it starts clean, with 0 votes and no test records. The free plan allows two projects.

## 1. Create the project

1. Sign in at https://supabase.com/dashboard and click **New project**.
2. Choose these settings:
   - **Name:** `kcfa-2026-test` (or `kcfa-2026` for the real one).
   - **Database password:** click **Generate** and save it in your password manager. The app doesn't need it, but you may for support.
   - **Region:** **West EU (London)**, the same city as the website's server on Vercel, so pages load faster.
3. Click **Create**, then wait 1–2 minutes until the project is ready.

## 2. Create the database

1. Left menu: **SQL Editor**, then **New query**.
2. Open `C:\Users\User\Downloads\SOLO award\KCFA-database-setup.sql` in Notepad. Select all (Ctrl+A), copy, and paste into the editor.
3. Click **Run**. You should see **Success. No rows returned**.
4. Run it **once only**. Running it a second time fails, because the tables already exist; that is harmless, but it means you already ran it.

This creates:
- every table, security rule and function, plus the two storage buckets (photos are public, receipts are private);
- the two bank accounts, with StrongXMedia on Moniepoint;
- the seven nominees, all at 0 votes.

Voting starts **closed**.

## 3. Switch off public sign-ups

Go to **Authentication**, then **Sign In / Providers**, and turn **off** "Allow new users to sign up". Click **Save**.

Keep the **Email** provider itself enabled: admins sign in with an e-mail address and password. Admin accounts are created only by you, in step 6.

## 4. Put the keys in `.env.local`

The file `apf-kcfa-voting\.env.local` is already created and ignored by git. `IP_HASH_SALT` is already filled in with a random value. Open the file in Notepad or VS Code and paste three values:

| Line in `.env.local` | Where to copy it from in Supabase |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL=` | **Project Settings → Data API → Project URL** (looks like `https://abcdefgh.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=` | **Project Settings → API Keys → Publishable key** (starts `sb_publishable_`) |
| `SUPABASE_SERVICE_ROLE_KEY=` | **Project Settings → API Keys → Secret keys** → reveal and copy (starts `sb_secret_`) |

Paste right after the `=`, with no spaces or quotes, then save.

If your project only shows **Legacy API keys**:
- the `anon` key goes in the publishable line;
- the `service_role` key goes in the secret line.

Treat the **secret key** like a bank PIN:
- it must never go in a `NEXT_PUBLIC_` line, a screenshot, a chat or a git commit;
- if it ever leaks, create a new secret key in Supabase and delete the old one.

## 5. Test the connection

In PowerShell, from the `apf-kcfa-voting` folder:

```powershell
npm run check:supabase
```

The command is read-only and never prints your keys. It checks:
- that each key is the right kind (and that the secret key is not in a public variable);
- that the database is reachable and set up;
- that all seven nominees are visible;
- that each nominee shows the right bank account (StrongXMedia → Moniepoint, the others → OPay);
- that visitors cannot read private tables or edit nominees;
- that sign-ups are off;
- that the receipts bucket is private;
- whether an admin exists yet.

At this point, expect every line to pass except one warning: **No super admin yet**. Any **FAIL** line says what to fix.

## 6. Create your super admin account

In the same PowerShell window:

```powershell
npm run create-admin -- --email YOUR-EMAIL --name "YOUR NAME"
```

Type a strong password when asked; it stays hidden. Then run `npm run check:supabase` again. It should end with **0 failed**.

## 7. Hand over for the live tests

Tell Claude "connected". Don't send the keys: they are already in `.env.local`, and the app reads them from there. Claude will then run the site locally and work through the live checklist in `docs/QA_REPORT.md`:
- sign in;
- a StrongXMedia vote and an OPay vote, each with a test receipt;
- refusal of a duplicate reference and of a wrong amount;
- one approval and one rejection, with the leaderboard updating live;
- close and reopen voting;
- photo and poster upload;
- CSV export.

**You** will type your admin password into the sign-in page yourself.

## Good to know (free plan)

- A free project **pauses after about a week with no activity**. Unpause it from the dashboard. During the competition, normal traffic keeps it awake.
- Storage is limited to 1 GB. Receipts are usually 0.2–1 MB after the site shrinks them, so that holds a few thousand. If you expect very heavy voting, consider the Pro plan for the real project.
