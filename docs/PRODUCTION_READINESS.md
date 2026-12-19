# AfroLink — Project Status & Production Readiness Report

**Date:** December 19, 2026  
**Repository:** `https://github.com/EspenQueston/afrolink.git` (`main` @ `e52c338`)  
**Mobile App Version:** `v0.3.0` (`com.afrolink.app` · Expo EAS Project `17e4157c-9174-4b4b-90da-0bb9b8cbc381`)  
**Cloud Backend:** Supabase Project `ydrdrbovovvhigbbxwqt` (`ap-southeast-1`, Postgres `17.12`, 179 published listings across 6 Guangdong cities)

---

## 1. Executive Snapshot

AfroLink is **Feature-Complete Beta (`v0.3.0`)** across all four product surfaces (Public Web/PWA, Native Mobile App, Partner Portal, and Admin Back-Office). The core journey — *Discover → Verify Trust Signals → Compare/Estimate → Submit Structured Inquiry/Booking → Continue on WhatsApp/WeChat* — plus B2B partner onboarding/plans, Resend email alerts, push notification pipelines, and Google Play/Apple compliance foundations are implemented and pushed to GitHub.

What remains before public launch is **cloud deployment & live external provider wiring** (custom HTTPS domain, verifying a sending domain in Resend, switching runtime flags from local/memory mode to strict `postgres`/`supabase`/`live`, provisioning Mapbox/OTP/AV/Sentry keys, completing legal entity details in `Mentions Légales`, and executing Play Store / App Store / China APK releases).

| Surface / Layer | Current State | Readiness | Remaining Before Public Launch |
| --- | --- | --- | --- |
| **Public Web & PWA** (`apps/web`) | Feature-complete, mobile-first, pure-emerald Auth, Dianping nav, `/legal/delete-account` live | **93%** | HTTPS hosting, live `postgres` mode, registered company details in `mentions/page.tsx` |
| **Mobile App — Android & iOS** (`apps/mobile`) | Feature-complete (`v0.3.0`), `eas.json` `staging`/`production` hardened, city picker & tight 2-col cards | **90%** | Real HTTPS API URL & anon key in EAS secrets, FCM v1/APNs creds, `.aab`/`.ipa` builds & store assets |
| **Partner Self-Service Portal** (Web + Mobile) | KYB upload, tariffs/policies, 4 B2B plans (`$0/$79/$199/$399`) + `partner_subscriptions` table, 3 KPIs | **93%** | Live partner onboarding & verified Resend domain for partner-facing emails |
| **Admin Back-Office** (`apps/admin`) | Listings (`179`), B2B/Meituan editors, bookings, KYB, moderation, 1-click Plan activation (`/billing`) | **93%** | Protected HTTPS deployment (`admin.domain.com`) & admin MFA/RBAC in production |
| **Database & Storage** (Supabase Cloud) | 179 listings, `partner_subscriptions`, `user_push_tokens`, `notification_preferences`, private KYB bucket | **90%** | Switch runtime to `AFROLINK_DATABASE_MODE=postgres`, full RLS audit & automated backups |
| **Code Quality & Git/CI** | Pushed to GitHub (`origin/main`), `.github/workflows/ci.yml` present, `14/14` typecheck, `83/83` unit tests | **95%** | Confirm green CI run on GitHub & add branch protection; re-run full `test:e2e` before release tag |
| **External Live Providers** | **Resend live-tested in sandbox** (`onboarding@resend.dev`); SMS/OTP, AV scan, Mapbox CN & Sentry pending | **45%** | **P0 Blocker** — Resend domain verification + live OTP/AV/Mapbox/Sentry keys required in `production` |

> [!CAUTION]
> **Security Action Required (Local Working Tree):** `.env.example` currently has an uncommitted `RESEND_API_KEY` value in the local working tree. It is **not** committed to Git (`RESEND_API_KEY` is already saved in untracked `.env.local`, `apps/web/.env.local`, and `apps/admin/.env.local`). Clear the key from `.env.example` (and rotate it in Resend if ever shared outside local files) before the next commit.

---

## 2. What Has Already Been Built & Verified

### 2.1 Discovery, Markets, Navigation & UI/UX
- **179 published listings** synced in Supabase Cloud across **6 Guangdong cities** (`Guangzhou`, `Foshan`, `Shenzhen`, `Dongguan`, `Zhongshan`, `Zhaoqing`).
- **8 core categories**: Wholesale Markets (`markets`), Freight Forwarders (`freight`), Sourcing Agents (`sourcing`), Interpreters (`interpreters`), Hotels (`hotels`), Restaurants (`restaurants`), Offices & Workspaces (`offices`), and Business Services (`business_services`).
- **Unified Bottom Navigation (1:1 PWA & Native Mobile App, `540255b`):**
  - `Accueil` (`Home`) · `Explorer` (`Explore`) · **`+ Devis`** (`Quote`) · `Itinéraire` (`Planner`) · `Moi` (`Me` / `Account`).
  - `Favoris` removed from main top menu and placed Dianping-style inside **`/account`** (with live dynamic `Favoris`, `Itinéraires`, `Devis`, and `Guides` counts) and **`Moi`**.
- **Mobile Explorer Enhancements (`e52c338`):** Compact **`📍 Province Guangdong ▾`** dropdown bottom-sheet picker (replaces horizontal city pill overflow) + tight 2-column Accueil-style cards (`paddingHorizontal: 6`, `gap: 6`, non-overlapping top-left price/category pill + bottom-right distance badge).
- **Pure-Emerald Animated Auth Screens (`ff9d7b2`, `4c37d2b`, `0021950`):** Menu/footer removed on `/auth/*`, animated emerald gradient backdrop (zero gold/yellow), back-to-home arrow + theme switcher only, dark-mode contrast fixed across Web, Mobile (`auth-ui.tsx`), and Admin (`afrolink-app-icon.png` restored + Chrome autofill CSS override).
- **Layout & Text Polish (`c5ae84f`, `a5681ca`, `ff9d7b2`):** Eliminated stale desktop full-bleed width flash on client-side `<Link>` navigation via `usePathname()` in `SiteShell`; removed grey filler text on `/download`, `/account`, and `/about`.
- **Bilingual Support (`fr` / `en`):** Active across Web, Mobile, and Admin. *(Chinese `zh-CN` UI intentionally paused for now.)*

### 2.2 Freight, Sourcing & Interpreters (B2B Engine — 100% Complete)
- **Unified Global Freight Pricing Engine** (`packages/domain/src/freight-pricing.ts`):
  - Enforces **1 country = 1 local currency** automatically (`CG` → `FCFA`, `CD` → `USD`, `TG` → `FCFA`, `SN/CI/BJ/ML` → `FCFA`, `CM/GA` → `FCFA`, `NG/KE` → `USD`).
  - Single-line **Country → City → Shipping Mode** filters (`Air Cargo`, `Express`, `Sea LCL`). **`Sea FCL` completely removed** across all schemas, seeds, UI, and Supabase (`761ea08`).
  - **All 5 pilot freight forwarders complete (`5ebe4bb`):** **Krichda Services**, **ISA Logistics**, **Sahel Pearl Cargo**, **AirBridge Cargo Shenzhen**, and **Atlantic Port Maritime** now all include per-country `currency`, `cityRates`, and native `tariffGrid` rows in `seed-data.ts`, `pilot-listings.ts`, and Supabase Cloud.
- **WSM-HC Multi-Criteria Matching** (`packages/domain/src/b2b-matching.ts`), **Sourcing Agents** (commission `%`, MOQ, QC), and **Interpreters** (spoken languages, in-city vs out-of-city daily rate).
- **1:1 Dedicated Views** on Web (`freight-detail-view.tsx`, `sourcing-detail-view.tsx`, `interpreter-detail-view.tsx`), Mobile (`mobile-freight-section.tsx`, `mobile-sourcing-section.tsx`, `mobile-interpreter-section.tsx`), and Admin (`admin-b2b-profile-editor.tsx`).

### 2.3 Hotels, Restaurants, Offices & Business Services (Meituan Model — 100% Complete)
- **3 Accommodations & 3 Restaurants** with full `accommodationProfile` & `restaurantProfile` schemas synced across Web, Mobile, and Supabase Cloud.
- **Hotels (`accommodation-detail-view.tsx` / `mobile-accommodation-section.tsx`):** Multi-room selection, calendar check-in (`≥ 12:00`) / check-out (`≤ 14:00`), hotel policy block editable in Admin/Partner Portal, direct contact popup.
- **Restaurants (`restaurant-detail-view.tsx` / `mobile-restaurant-section.tsx`):** Signature dishes & set menus (FR/EN + Chinese), booking date `≤ 1 month`, editable opening hours & time slots in Admin.
- **Offices & Business Services:** 1-Tap Quick Inquiry modal (`bookingType: 'office'`) with explicit legal/banking boundary disclaimer.
- **Admin Contextual Editor:** `admin-meituan-profile-editor.tsx` + `/bookings` vertical filters.

### 2.4 Partner Portal, B2B Plans & Trust/KYB
- **Self-Service KYB & Uploads:** Private Supabase Storage bucket `kyb-documents` (5 MB, signed URL TTL `≤ 120s`), public `partner-media` bucket, real scannable WeChat QR codes (`wechatQrUrl`), and 3 honest KPIs (`Vues fiche`, `Clics contact`, `Demandes directes`).
- **4 B2B Partner Plans ("Option rapide" — `b6be1af`, `4ba65aa`, `5385baf`, `08f92ea`):**
  - Official tiers & monthly pricing: **Starter (`$0` · 0 cr.)**, **Verified (`$79` · 15 cr.)**, **Growth (`$199` · 45 cr.)**, **Business (`$399` · 120 cr.)**.
  - Mobile-first **2-column snapping carousel with `‹` / `›` arrows** on both `/partner/join` (PWA) and `apps/mobile/app/partner/onboarding.tsx`.
  - Backed by Supabase **`public.partner_subscriptions`** table (with RLS), Resend email alerts (`notifyAdminOfPartnerPlanRequest`), and 1-click **Admin `/billing` activation** (30 days + automatic credit grant).
- **Partner Hub Login Loop Fixed (`1cbb091`):** Separated `401` (unauthenticated → `/auth/sign-in`) from `403` (signed-in without linked business → claim CTA on `/partner/join`).

### 2.5 Email (Resend), Notifications, Security & Store Compliance
- **Resend Integration (`5ebe4bb`, `b6be1af`):** `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and `AFROLINK_ADMIN_EMAIL` added to `packages/config/src/env.ts` and `.env.local` files; `Idempotency-Key` + `429`/`5xx` retry backoff wired in `booking-email.ts` and `providers.ts`. Live smoke test **passed** (`HTTP 200`, ID `01a263ad-3d50-7bdf-851c-da1fffede289`, idempotency confirmed).
- **Push Notifications & Preferences:** `user_push_tokens` & `notification_preferences` tables in Supabase, 60s dedup, Expo Push fan-out, China non-GMS silent fallback, separate promotional opt-in (off by default).
- **P1 Store Compliance Completed (`5ebe4bb`):**
  - Public **Web Account Deletion Portal** live at `/[locale]/legal/delete-account` (`delete-account-panel.tsx` + `POST /api/v1/me/delete`) — satisfies Google Play requirement.
  - Bilingual **Privacy & PIPL Policy** updated (`/[locale]/legal/privacy/page.tsx`) with Data Safety disclosures and link to account deletion.
  - Mobile **in-app 1-tap account deletion** (`apps/mobile/app/settings/privacy.tsx`) + `NSCameraUsageDescription` / `cameraPermission` (`apps/mobile/app.config.ts`).
  - `apps/mobile/eas.json` `staging` & `production` updated with HTTPS API URLs, `EXPO_PUBLIC_ALLOW_CLEARTEXT_HTTP: "0"`, and Android `app-bundle` (`.aab`).
- **Recent Security Audit Hardening (`0021950`):** Closed PII leak on `GET /api/v1/partner/subscriptions` (now requires auth `401` and filters strictly by actor email), added IP rate-limiting (5/10 min) & `4 KB` payload cap on `POST`, enforced `sales:manage_credits` RBAC + `z.string().uuid()` on Admin `PATCH /api/admin/subscriptions/[id]`.

### 2.6 Verified Baseline
- **Git Remote & CI:** Connected to `https://github.com/EspenQueston/afrolink.git` (`main` @ `e52c338`) with `.github/workflows/ci.yml` (typecheck, lint, unit, E2E, build, Postgres/pgTAP, Android Metro bundle).
- **`pnpm typecheck`:** **14/14 packages + E2E — 0 errors** *(verified on `e52c338`)*
- **`pnpm test`:** **20/20 files, 83/83 unit tests passing** *(17 Postgres integration tests run in CI Docker)*
- **`pnpm test:e2e`:** **21/21 suites, 241/241 E2E tests passing** *(baseline verified on `896627d`; re-run in CI before production tag)*

---

## 3. What Is Missing Before Production

### P0 — Critical Production Blockers (Must Complete Before Go-Live)

1. **Clear Accidental `RESEND_API_KEY` from Local `.env.example`**
   - Remove the real key from tracked `.env.example` (keep only empty `RESEND_API_KEY=`), ensure it stays solely in `.env.local` / cloud secrets, and rotate in Resend if needed.
2. **Verify Custom Sending Domain in Resend**
   - Currently restricted to Resend's sandbox (`onboarding@resend.dev` → delivers only to `bizkey2024@gmail.com`).
   - **Action:** Verify a subdomain (e.g., `mail.afrolink.app`) at `https://resend.com/domains` and update `RESEND_FROM_EMAIL="AfroLink <no-reply@mail.afrolink.app>"` to unlock sending to all clients and partners.
3. **Switch Runtime From Local/Memory Mode to Production Cloud Mode**
   - Locally still using `http://172.20.10.2:3100/api/v1` (`preview` EAS profile) and `AFROLINK_DATABASE_MODE=memory` (`.afrolink-local-state.json` fallback).
   - `packages/config/src/env.ts` strictly enforces in `AFROLINK_ENV=production`:
     - `AFROLINK_DATABASE_MODE=postgres` + `DATABASE_URL`
     - `AFROLINK_AUTH_MODE=supabase` + `SUPABASE_SERVICE_ROLE_KEY`
     - `AFROLINK_STORAGE_MODE=supabase`
     - `AFROLINK_NOTIFICATION_MODE=live`, `AFROLINK_AV_MODE=live`, `AFROLINK_OTP_MODE=live`
     - Non-placeholder `SUPABASE_ANON_KEY`, `WEBHOOK_SIGNING_SECRET` (`≥ 32` chars), and non-zero 32-byte `ORG_REGISTRATION_ENCRYPTION_KEY`.
4. **Live External Providers (OTP, AV Scan, Mapbox CN, Sentry)**
   - Configure SMS/WhatsApp OTP provider (e.g., Twilio Verify / Alibaba Cloud SMS), malware scan hook for KYB uploads, production Mapbox token (or Amap/Gaode SDK key for China), and Sentry DSN + uptime monitor on `/api/v1/health`.
5. **Supabase Security & Operations Hardening**
   - Verify RLS policies on every table (including `partner_subscriptions`, `user_push_tokens`, `notification_preferences`, `direct_bookings`, `verification_cases`), enable PITR/daily backups, and test `POST /api/v1/me/delete` end-to-end against `auth.users` in `postgres` mode.

### P1 — Remaining Store & Legal Items

6. **Real Registered Legal Entity Info (`apps/web/app/[locale]/legal/mentions/page.tsx`)**
   - Add real company name, registration details, registered address, and monitored support email (e.g., `contact@afrolink.app`) in Mentions Légales, CGU, and Privacy Policy.
7. **Replace Seed/Demo Contact Numbers & Complete Partner Onboarding**
   - Swap placeholder phone/WeChat/QR values on pilot listings with verified real partner contacts and WeChat QRs.
8. **EAS Secrets & Store Submission IDs (`apps/mobile/eas.json`)**
   - Replace placeholder `https://afrolink.app/api/v1` / `https://staging.afrolink.app/api/v1` with the final domain, inject `EXPO_PUBLIC_SUPABASE_ANON_KEY`, fill `submit.production` (Google Play service account JSON + Apple `appleId`, `ascAppId`, `appleTeamId`), and configure FCM v1 + APNs push credentials.

### P2 — Post-Launch / Optional Growth Features
- **Automated Stripe / Alipay / WeChat Pay billing** (upgrade from current manual B2B activation + Resend flow).
- **Chinese (`zh-CN`) UI localization** (intentionally paused).
- **In-app Camera QR Scanner** for on-site partner counter check-in (currently paste-token / deep-link).
- **Verified-Customer Review Eligibility Tuning**, collaborative sourcing trips, and advanced route optimization.

---

## 4. Phased Go-Live Roadmap

### Phase A — Online Domain & Cloud Hosting (Web/PWA + Admin + API)
1. Purchase domain (e.g., `afrolink.app`) and configure DNS on **Cloudflare** (`afrolink.app` → `apps/web`, `admin.afrolink.app` → `apps/admin`).
2. Deploy on **Vercel** (or Fly.io / Railway) in **Hong Kong (`hkg1`) or Singapore (`sin1`)** for low latency to both Guangdong and Africa without mainland ICP delay.
3. Verify sending subdomain (`mail.afrolink.app`) in **Resend** and set `RESEND_FROM_EMAIL`.
4. Inject all required `AFROLINK_ENV=production` secrets, run CI checks, and smoke-test live HTTPS (Auth, KYB private upload, Booking/Plan Resend email, `POST /me/delete`).

### Phase B — Google Play Store (Android `.aab`)
1. Register Google Play Developer account (\$25; **Organization** avoids the 14-day / 12-tester personal closed test).
2. Run `eas build --platform android --profile production` (`.aab`, `usesCleartextTraffic: false`, HTTPS API) and upload via `eas submit`.
3. Complete Play Console listing: 512×512 icon, 1024×500 feature graphic, 4–8 screenshots (FR/EN), **Privacy Policy URL** (`/en/legal/privacy`), **Account Deletion URL** (`/en/legal/delete-account`), Data Safety form, IARC rating.
4. Configure **FCM v1** credentials in Expo EAS for live Android push notifications.

### Phase C — Apple App Store (iOS `.ipa`)
1. Enroll in Apple Developer Program (\$99/year; Organization recommended). Create App ID `com.afrolink.app` with Push Notifications.
2. Run `eas build --platform ios --profile production` and `eas submit` to TestFlight; test on physical iPhones.
3. Complete App Store Connect: verify in-app deletion (`5.1.1(v)`), provide demo buyer + partner accounts in Review Notes (`2.1`), fill App Privacy nutrition labels, upload 6.9"/6.7" iPhone + 13" iPad screenshots. *(Sign in with Apple `4.8` not needed unless social login is added.)*

### Phase D — China-Specific Distribution & Field Launch
1. Build a production-signed `.apk` (HTTPS API, never LAN) and host it on `https://<domain>/download` with SHA-256 checksum & QR code for users in Guangdong without Google Play.
2. Keep **Expo EAS OTA** (`production` channel) active for rapid JS/UI updates.
3. Onboard the first 20–30 verified partners with real KYB docs & WeChat QR codes, and run weekly Admin freshness checks.

---

## 5. Pre-Launch Go / No-Go Checklist

- [x] **Git Remote & CI:** Pushed to `https://github.com/EspenQueston/afrolink.git` with `.github/workflows/ci.yml`.
- [x] **P1 Store Files & Config:** `/legal/delete-account`, bilingual Privacy Policy, `NSCameraUsageDescription`, `eas.json` `production` `.aab` / HTTPS-only.
- [x] **Pilot Freight Tariff Completeness:** All 5 forwarders have `currency`, `cityRates`, and `tariffGrid`; `Sea FCL` fully removed.
- [x] **Partner B2B Plans MVP:** `partner_subscriptions` table in Supabase + `/partner/join` & Mobile UI + Resend alert + 1-click Admin `/billing` activation + security fixes (`0021950`).
- [ ] **Clean `.env.example`:** Remove uncommitted real `RESEND_API_KEY` from `.env.example`.
- [ ] **Domain & HTTPS:** `afrolink.app` and `admin.afrolink.app` live over HTTPS.
- [ ] **Resend Domain Verified:** `RESEND_FROM_EMAIL` switched off `onboarding@resend.dev` to verified subdomain.
- [ ] **Production Env & Providers:** `postgres`/`supabase`/`live` flags active; SMS/OTP, AV scan, Mapbox CN, Sentry, FCM v1, APNs configured.
- [ ] **Legal Entity & Real Contacts:** Registered company info in `mentions/page.tsx`; real partner contacts/WeChat QRs onboarded.
- [ ] **CI Green + Full E2E Re-run:** Confirm GitHub Actions pass (`quality-and-security`, `database`, `mobile-bundle`).
- [ ] **Google Play Store Live:** Production `.aab` approved & published.
- [ ] **Apple App Store Live:** Production `.ipa` approved & published.
- [ ] **China APK Page Live:** Production-signed `.apk` published on `/download` (never committed to git).
