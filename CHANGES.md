# Deployment fixes (30 Nov 2026)

Backend
- `logger.js`: in production, log to the console (Render only shows console output; files were invisible).
- `app.js`: `trust proxy` so the rate limiter sees real visitor IPs behind Render; CORS list now ignores spaces and trailing slashes and answers 403 with a clear message.
- `sale.service.js`: receipt numbers use 6 random hex characters (old 4-digit suffix could clash after ~100 sales a day).
- `package.json` + lock: `prisma` moved to dependencies and `postinstall: prisma generate`, so Render's build can generate the client.
- `.env.example`: Neon (direct connection string) and CORS notes.

Frontend
- `api.js`: 60 s request timeout (was 15 s) so a sleeping free-tier API can wake up.
- `LoginPage.jsx`: tells the visitor why the first sign-in can be slow.
- `POSPage.jsx`: a sale the server rejects (e.g. not enough stock) now shows the reason instead of being queued and reported as "completed".
- `vite.config.js`: API cache rules matched only `*.railway.app`; now match the API on any host.
- `public/icons/*`, `public/favicon.ico`: the PWA icons and favicon referenced by the app did not exist.

README: deployment steps for Neon + Render + Vercel; stale notes corrected.

Not changed (see README "Known limitations"): client-supplied unit price is trusted by the server; refresh-token hash does not distinguish tokens (bcrypt 72-character limit).
Not run here: `npm install`, `vite build`, a live database. Syntax of every backend file was checked with `node --check`.

# Round 2: cashier accounts and sign-in problems

- Users form: new users default to the first branch ("No branch" is only offered for admins) and a blank password/branch is no longer sent. Before, the default "No branch" made creating a cashier fail with "Invalid reference".
- `POST /auth/register`: falls back to the creating admin's branch; managers and cashiers must have a branch (a branchless cashier can sign in but cannot sell or sync).
- `PUT /users/:id`: only firstName, lastName, email, isActive, branchId, role and password can be changed (before, any field in the request was saved). A new password or a deactivation ends that user's saved sign-in.
- Seed: running `npm run db:seed` again repairs the two demo accounts (password, active, role, branch).
- Backend terminal now prints the reason for every 401, e.g. `401 POST /api/v1/sales -> TOKEN_EXPIRED: Token expired`.
- When the app has to sign you out, the login page now says why.

# Round 3: "Product ... not found"

- `db.js` / `syncEngine.js`: the full data load at app start now replaces the browser's product, category and inventory copies instead of only adding to them. Before, products from an older database (before a reset or re-seed) stayed in the browser with their old IDs and the server answered "Product <id> not found".

# Round 4: private admin, cashier-only public demo

- Settings → Change password (`POST /auth/change-password`): needs the current password, minimum 8 characters, and keeps you signed in with fresh tokens.
- Seed: the admin password now comes from `ADMIN_PASSWORD` (or is generated and printed once) and re-running the seed never overwrites it. The sign-in page no longer shows the admin email or password; it shows the demo cashier only, with a button that fills it in.
- `DEMO_MODE=true` on the deployed API stops visitors from changing the shared cashier password (change-password and the user-update endpoint).
- Sign-in is limited to 20 attempts per 15 minutes per visitor IP (the rest of the API keeps its own limit).
- Report endpoints are now admin/manager-only on the server (the pages were already hidden from cashiers).
