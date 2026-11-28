# Authentication

AfroLink uses **Supabase Auth** for identity (email + password, email confirmation, password reset,
TOTP two-step verification). Browsers and the mobile app never call Supabase directly (ADR 0003):
they call the AfroLink API, which talks to Supabase server-side.

## Modes

| `AFROLINK_AUTH_MODE` | Use | Behaviour |
|---|---|---|
| `local` (default) | developer machine, automated tests | demo sign-in (no password check, roles from the request, MFA codes `000000`/`123456`). Refused when `AFROLINK_ENV` is `staging` or `production`. |
| `supabase` | staging, production (enforced) | real accounts; roles, organisations and the blocked flag are read from the database on every request (30 s cache). |

## Sessions

| Client | Lifetime | Renewal |
|---|---|---|
| Web (`/fr`, `/en`) | 7 days from sign-in | sign in again |
| Admin back-office | 8 hours, MFA required at every sign-in | sign in again |
| Mobile app | 24 h app session | renewed silently with the Supabase refresh token stored in the encrypted keystore |

Cookies: `afrolink_session` (signed, httpOnly) and `afrolink_refresh` (httpOnly, `Path=/api`, `SameSite=Strict`).

## Rules

- Password: 10+ characters, upper case, lower case, digit.
- Phone: mandatory at sign-up; China (+86) or one of the 54 African countries only
  (`packages/schemas/src/phone.ts`, enforced again by `profiles_phone_e164_allowed` in the database).
- Two-step verification: mandatory for every staff account, optional for users and partners
  (“My account → Security”). Staff privileges in the database require `aal = aal2` (migration 0011).

## API

Web / mobile (`/api/v1/auth/*`): `session` (POST sign-in, DELETE sign-out), `sign-up`, `confirm`,
`confirm/resend`, `password/forgot`, `password`, `mfa` (GET, DELETE), `mfa/enroll`, `mfa/enroll/verify`,
`mfa/verify`, `refresh` (mobile); `/api/v1/me/phone`.

Admin (`/api/admin/auth/*`): `session`, `mfa` (GET status, POST verify / finish setup), `mfa/enroll`.

## Environment variables

| Variable | Where | Notes |
|---|---|---|
| `AFROLINK_AUTH_MODE=supabase` | web, admin | |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | web, admin | project URL and anon/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | web, admin (server only) | reads roles; never expose to the browser |
| `AFROLINK_SESSION_SECRET` | web, admin | 32+ random characters, same value on both apps; required in staging/production |
| `NEXT_PUBLIC_WEB_URL` | web, admin | public web origin used in email links |
| `EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_WEB_URL` | mobile | |

## Supabase dashboard settings (hosted project)

`supabase/config.toml` applies these locally; on the hosted project set them in the dashboard:

1. **Authentication → Sign In / Providers → Email**: confirm email ON, secure email change ON.
2. **Authentication → Policies (password)**: minimum length 10, “lowercase, uppercase letters and digits”.
3. **Authentication → Multi-Factor**: TOTP enabled (enroll + verify).
4. **Authentication → URL Configuration**: Site URL = public web URL; redirect URLs = `<web>/**`, `<admin>/**`.
5. **Authentication → Emails → Templates**: paste `supabase/templates/confirmation.html`, `recovery.html`,
   `email_change.html` (links use `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=…`).
6. **Authentication → Emails → SMTP**: a real email provider (the built-in sender is limited to a few emails per hour).

## First admin account

1. Sign up on the website with the admin’s email, confirm the email.
2. In SQL: `insert into public.user_roles (user_id, role_key) select id, 'admin' from auth.users where email = '<email>';`
3. Sign in at the back-office: the first sign-in asks to scan a QR code with an authenticator app.

## Tests

- `pnpm test`, `pnpm test:e2e` — local mode (unit + in-process E2E, incl. `tests/e2e/r2/auth-flows.e2e.test.ts`).
- `bash scripts/ci/verify-database.sh` — migrations round trip + pgTAP (incl. aal2 and phone rules).
- `node scripts/ci/auth-supabase-e2e.mjs` — real Supabase Auth: sign-up, email link (Mailpit), MFA,
  password reset, mobile refresh, admin MFA, role revocation (40 checks). See the header of the script.
