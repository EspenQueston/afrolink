# AfroLink — Project Status & Production Readiness Report

**Date:** December 9, 2026  
**Repository:** `afrolink` monorepo (`main` @ `761ea08`)  
**Mobile App Version:** `v0.3.0` (`com.afrolink.app` · Expo EAS Project `17e4157c-9174-4b4b-90da-0bb9b8cbc381`)  
**Cloud Backend:** Supabase Project `ydrdrbovovvhigbbxwqt` (179 published listings across 6 Guangdong cities)

---

## 1. Executive Snapshot

AfroLink has reached **Feature-Complete Beta (`v0.3.0`)** across all four product surfaces (Public Web/PWA, Native Mobile App, Partner Portal, and Admin Back-Office). The core user journey — *Discover → Verify Trust Signals → Compare/Estimate → Submit Structured Inquiry/Booking → Continue on WhatsApp/WeChat* — is end-to-end functional, type-safe, and verified by automated unit and E2E test suites.

What remains before public launch is **infrastructure & distribution hardening** (deploying to a custom HTTPS domain, switching runtime flags from local/memory mode to strict Postgres/Supabase/live providers, configuring real SMTP/OTP/monitoring, completing data onboarding for remaining pilot partners, and executing Google Play Store & Apple App Store submissions).

| Surface / Layer | Current State | Readiness | Blocking Before Public Launch? |
| --- | --- | --- | --- |
| **Public Web & PWA** (`apps/web`) | Feature-complete, mobile-first, 1:1 design parity | **90%** | Needs cloud hosting (HTTPS domain), live Postgres env, real legal entity details |
| **Mobile App — Android & iOS** (`apps/mobile`) | Feature-complete (`v0.3.0`), EAS OTA `preview` live | **85%** | Needs HTTPS API URL in `eas.json` `production`, `.aab` / `.ipa` store builds, store assets |
| **Partner Self-Service Portal** (Web + Mobile) | KYB upload, profile/tariffs/policies, request tracking, 3 KPIs | **90%** | Needs real partner account onboarding & live email/push alerts |
| **Admin Back-Office** (`apps/admin`) | Listings, B2B tariffs/cities, bookings, KYB, moderation, hours | **90%** | Needs protected HTTPS deployment (`admin.domain.com`) & admin MFA/RBAC |
| **Database & Storage** (Supabase Cloud) | 179 listings, migrations, `kyb-documents` (private) & `partner-media` (public) | **85%** | Needs `AFROLINK_DATABASE_MODE=postgres` switch, RLS audit & automated backups |
| **Code Quality & QA** | `14/14` typecheck, `83/83` unit tests, `241/241` E2E tests | **95%** | Needs Git remote (GitHub/GitLab) + CI/CD pipeline |
| **External Live Providers** | Local/log stubs for SMTP email, SMS/OTP, AV scan, Mapbox CN key | **30%** | **P0 Blocker** — required by `packages/config/src/env.ts` in `production` mode |

---

## 2. What Has Already Been Built & Verified

### 2.1 Discovery, Markets & Guangdong Coverage
- **179 published listings** synced in Supabase Cloud across **6 Guangdong cities** (Guangzhou, Foshan, Shenzhen, Dongguan, Zhongshan, Zhaoqing).
- **8 core categories**: Wholesale Markets (`markets`), Freight Forwarders (`freight`), Sourcing Agents (`sourcing`), Interpreters (`interpreters`), Hotels (`hotels`), Restaurants (`restaurants`), Offices & Workspaces (`offices`), and Business Services (`business_services`).
- **Mobile-first UI & Branding**: Unified 5-color brand palette (Deep Emerald `#064E3B`, Gold `#F59E0B`, Ink `#0B1A16`, Sand `#F3F5EE`, White `#FFFFFF`), compact mobile gutters and card spacing across Web/PWA and React Native, single-line horizontal filter bars, and portal-mounted full-screen Album & Lightbox viewer.
- **Sourcing Trips & Favorites**: Express 1-day sourcing itineraries, saved places/favorites synchronized per account, Chinese addresses + copy-to-clipboard + external map links.
- **Bilingual Support (`fr` / `en`)**: Active across Web, Mobile, and Admin. *(Chinese `zh-CN` UI was intentionally disabled per product decision and remains optional for a later phase.)*

### 2.2 Freight, Sourcing & Interpreters (B2B Engine)
- **Unified Global Freight Pricing Engine** (`packages/domain/src/freight-pricing.ts`):
  - Enforces **1 country = 1 local currency** automatically (e.g., Congo-Brazzaville `FCFA`, DR Congo `USD`, Togo `FCFA`).
  - Supports **Country → City → Shipping Mode** (`Air Cargo`, `Express`, `Sea LCL`) single-line filter hierarchy (`Sea FCL` completely removed across all surfaces and database).
  - Real official tariff grids live for **Krichda Services** (8 FCFA tariffs across Brazzaville & Pointe-Noire) and **ISA Logistics** (21 tariffs across DR Congo, Congo-Brazzaville, and Togo).
  - Interactive **Instant Freight Estimator** & **Quick Product Estimate** synchronized 1:1 between Web/PWA and Mobile.
- **Sourcing Agents**: Commission percentage (`%`), MOQ, product specialties, factory audit/QC services, structured quote form.
- **Interpreters**: Spoken languages, daily rate **in-city** vs **out-of-city**, specialization, structured booking/quote request.

### 2.3 Hotels, Restaurants, Offices & Business Services
- **Hotels**: Mini-booking form with guest name, phone/WhatsApp, multi-room selection, calendar check-in (≥ 12:00) / check-out (≤ 14:00), hotel policy section (accepted / prohibited / conditions) manageable from Admin & Partner Portal, confirmation popup with direct entity contacts (WhatsApp, WeChat, Phone, Email).
- **Restaurants**: Mini-booking form with date capped at ≤ 1 month, editable opening hours & time slots in Admin, confirmation popup with direct entity contacts.
- **Offices & Business Services**: 1-Tap Quick Inquiry modal (`bookingType: 'office'`) for *"Demander une visite / salle"* and *"Demander une consultation"* with an explicit legal/banking boundary disclaimer (AfroLink connects users to professionals and is not itself a legal/banking provider).
- **Universal Reviews & Comments**: Comment/review space enabled across all listing categories with rating display and moderation support.

### 2.4 Trust, KYB Verification & Contact Channels
- **Real Scannable WeChat QR Codes** (`wechatQrUrl`) rendered in a dedicated modal on Web & Mobile, editable from both Partner Portal and Admin.
- **Self-Service Partner KYB & Secure Uploads**:
  - Supabase Storage buckets configured: `kyb-documents` (**private**, 5 MB max, signed URL TTL ≤ 120s) and `partner-media` (**public**, 5 MB max).
  - Direct file/photo upload endpoints (`POST /api/v1/partner/upload`) and KYB submission (`GET/POST /api/v1/partner/kyb`) working on both Web and Mobile (`expo-image-picker`).
  - Clear visual distinction between **KYB Verified** badges and paid/sponsored placements.
- **Partner Dashboard & Real KPIs**: Self-service workspace for all non-market service providers to manage their services, pricing grids, policies, bookings/inquiries, and track 3 honest activity metrics (`Vues fiche`, `Clics contact`, `Demandes directes`).

### 2.5 Notifications, Privacy & Compliance Foundations
- **Real-Time Tracking & Expo Push**: `user_push_tokens` & `notification_preferences` tables in Supabase, 60s deduplication, non-blocking Expo Push fan-out on request status transitions (`confirmed`, `quoted`, `contacted`), China non-GMS silent fallback, and separate opt-in toggle for promotional alerts (off by default).
- **In-App Privacy & Account Deletion** (`apps/mobile/app/settings/privacy.tsx`):
  - Personal data JSON export (`GET /me/export`).
  - Sign out all devices.
  - Link to Privacy & PIPL policy.
  - **In-app 1-tap Account Deletion** (`POST /me/delete` with confirmation) — already satisfies Apple App Store Guideline 5.1.1(v) and Google Play Data Safety requirements once wired to live production Postgres/Supabase Auth.

### 2.6 Automated Verification Baseline
- `pnpm typecheck`: **14/14 packages + E2E — 0 errors**
- `pnpm test`: **20/20 files, 83/83 unit tests passing**
- `pnpm test:e2e`: **21/21 suites, 241/241 E2E tests passing**

---

## 3. What Is Missing Before Production

### P0 — Critical Production Blockers (Must Complete Before Go-Live)

1. **No Git Remote & No CI/CD Pipeline**
   - Currently `git remote -v` is empty (all commits live locally only).
   - **Action:** Create a private GitHub/GitLab repository, push `main`, configure branch protection, and add a CI workflow running `pnpm typecheck` + `pnpm test` on every push.
2. **Switch Runtime From Local/Memory Mode to Production Cloud Mode**
   - Currently running locally on `http://172.20.10.2:3100/api/v1` with `AFROLINK_DATABASE_MODE=memory` (`.afrolink-local-state.json` fallback) and `EXPO_PUBLIC_ALLOW_CLEARTEXT_HTTP=1`.
   - `packages/config/src/env.ts` strictly enforces all of the following when `AFROLINK_ENV=production`:
     - `AFROLINK_DATABASE_MODE=postgres` + real `DATABASE_URL`
     - `AFROLINK_AUTH_MODE=supabase` + real `SUPABASE_SERVICE_ROLE_KEY`
     - `AFROLINK_STORAGE_MODE=supabase`
     - `AFROLINK_NOTIFICATION_MODE=live`
     - `AFROLINK_AV_MODE=live` (malware/file scan hook for KYB uploads)
     - `AFROLINK_OTP_MODE=live`
     - Non-placeholder `SUPABASE_ANON_KEY`, `WEBHOOK_SIGNING_SECRET` (≥ 32 chars), and non-zero 32-byte `ORG_REGISTRATION_ENCRYPTION_KEY`.
3. **Real Transactional Email & SMS/OTP Providers**
   - Admin booking notifications currently log `adminEmailStatus: logged_no_provider` locally.
   - **Action:** Connect **Resend** (or AWS SES / Postmark) for booking confirmations, admin alerts, and KYB status emails; connect an international SMS/WhatsApp OTP provider (e.g., Twilio Verify, Vonage, or Alibaba Cloud SMS for China + Africa delivery) if phone OTP is enabled at signup.
4. **Production Map Provider Key**
   - `apps/mobile/eas.json` sets `EXPO_PUBLIC_MAP_PROVIDER: "mapbox_cn"` for `staging`/`production`, while `preview` uses `osm_dev`.
   - **Action:** Provision a production Mapbox token (or Amap/Gaode Web/SDK key if targeting mainland China users heavily) and inject it into Web & EAS secrets.
5. **Supabase Security & Operations Hardening**
   - Audit Row-Level Security (RLS) policies on all tables (including newly added `user_push_tokens`, `notification_preferences`, `direct_bookings`, `verification_cases`).
   - Enable Supabase Point-in-Time Recovery (PITR) / daily automated backups.
   - Verify `POST /me/delete` cascades cleanly to `auth.users` via Supabase Admin API in `postgres` mode.
6. **Production Monitoring & Error Tracking**
   - Add **Sentry** (Web, Admin, Mobile) + uptime monitoring (e.g., Better Stack / UptimeRobot) on `/api/v1/health`.

### P1 — Store Compliance & Content Completeness

7. **Complete Data for Remaining Pilot Freight Forwarders & Partners**
   - Krichda Services and ISA Logistics have complete `cityRates` + native local-currency tariff grids; the other 3 pilot forwarders should be updated with real `cityRates`, local currencies, and real WeChat QR codes before launch.
   - Replace any demo/seed contact numbers or placeholder legal entity text (`Mentions Légales`, `CGU`, `Privacy Policy`, `support@afrolink...`) with real registered company details and a real monitored support email.
8. **Mobile `eas.json` Production Config**
   - Add `EXPO_PUBLIC_API_BASE_URL` (pointing to `https://api.<yourdomain>/api/v1` or `https://<yourdomain>/api/v1`) and `EXPO_PUBLIC_SUPABASE_ANON_KEY` to `staging` and `production` profiles in `apps/mobile/eas.json`.
   - Fill `submit.production` with Google Play service account JSON path and Apple App Store Connect IDs (`appleId`, `ascAppId`, `appleTeamId`).
   - Add `NSCameraUsageDescription` to `apps/mobile/app.config.ts` if direct camera capture is offered alongside photo library selection.
9. **Web-Based Account Deletion URL (Google Play Requirement)**
   - Google Play requires a public web URL where users can request account deletion even after uninstalling the app (e.g., `https://<yourdomain>/en/legal/delete-account`).

### P2 — Post-Launch / Optional Growth Features (Not Launch Blockers)
- **Chinese (`zh-CN`) UI localization**: intentionally paused for now; can be re-enabled in a future release once FR/EN traction is validated.
- **Review Eligibility Policy & Verified-Customer Badges**: prevent spam reviews by tying eligibility to completed inquiries or moderation rules.
- **Partner Monetization (Subscriptions / Sponsored Slots / Qualified Leads)**: Stripe / Alipay / WeChat Pay billing integration and clear sponsored disclosure analytics.
- **Collaborative Sourcing Trips & Advanced Route Optimization**.

---

## 4. Phased Go-Live Roadmap

### Phase A — Online Domain & Cloud Hosting (Web/PWA + Admin + API)
**Goal:** Move off local laptop (`172.20.10.2:3100`) to a fast, secure, always-online HTTPS stack accessible from both **Guangdong (China)** and **Africa**.

1. **Domain & DNS**
   - Purchase primary domain (e.g., `afrolink.app` or `afrolink.com`) and configure DNS on **Cloudflare**:
     - `afrolink.app` → Public Web & PWA (`apps/web`)
     - `admin.afrolink.app` → Admin Back-Office (`apps/admin`, restricted by auth + optional Cloudflare Access / IP allowlist)
2. **Hosting Region Strategy (China + Africa Latency)**
   - Deploy `apps/web` and `apps/admin` on **Vercel** (or Cloudflare Pages / Railway / Fly.io) with primary serverless region in **Hong Kong (`hkg1`) or Singapore (`sin1`)**.
   - *Why Hong Kong / Singapore?* Avoids mainland China ICP filing delays while keeping latency very low to Guangzhou/Foshan (< 40 ms) and solid routing to West/Central Africa.
3. **Production Environment Secrets**
   - Set all required `packages/config/src/env.ts` production variables in the hosting dashboard (`AFROLINK_ENV=production`, `AFROLINK_DATABASE_MODE=postgres`, `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ORG_REGISTRATION_ENCRYPTION_KEY`, `WEBHOOK_SIGNING_SECRET`, Resend API key, Sentry DSN).
4. **Smoke Test on Live HTTPS**
   - Verify PWA installability (`manifest.json` + service worker over HTTPS), Supabase Auth login/signup, KYB upload to private bucket, booking email delivery, and `POST /me/delete`.

---

### Phase B — Google Play Store (Android `.aab`)
**Goal:** Publish `com.afrolink.app` on Google Play for global & African Android users.

1. **Google Play Console Account**
   - Register a **Google Play Developer account** ($25 one-time fee).
   - *Note:* New **personal** developer accounts require a **14-day closed test with at least 12 opted-in testers** before Production access is unlocked. An **Organization** account (with D-U-N-S number) bypasses the 12-tester wait.
2. **Production Build & Signing**
   - Run `eas build --platform android --profile production` (produces a Play-signed `.aab` with `usesCleartextTraffic: false` and `EXPO_PUBLIC_API_BASE_URL=https://afrolink.app/api/v1`).
   - Upload via `eas submit --platform android --profile production` using a Google Play Service Account key.
3. **Store Listing & Compliance Forms**
   - App icon (512×512 PNG), Feature graphic (1024×500 PNG), at least 4–8 mobile screenshots (FR + EN).
   - **Privacy Policy URL**: `https://afrolink.app/en/legal/privacy`.
   - **Account Deletion URL**: `https://afrolink.app/en/legal/delete-account`.
   - **Data Safety Form**: declare email/name/phone (optional), approximate/precise location (only when in use, not shared with third parties), photos (user-uploaded profile/KYB), and push notification token.
   - **Content Rating (IARC)** & **Target Audience** (18+ / Business).
4. **Push Notifications on Android**
   - Upload Firebase Cloud Messaging (`FCM v1`) service account key to Expo EAS (`eas credentials`) so `expo-notifications` delivers live push notifications on Play Store Android builds.

---

### Phase C — Apple App Store (iOS `.ipa`)
**Goal:** Publish `com.afrolink.app` on iOS App Store via TestFlight → Production.

1. **Apple Developer Program**
   - Enroll in the **Apple Developer Program** ($99/year) — Organization enrollment recommended (requires D-U-N-S number, takes 1–2 weeks).
   - Create App ID `com.afrolink.app` with **Push Notifications** capability enabled and create the app record in **App Store Connect**.
2. **Production Build & TestFlight**
   - Run `eas build --platform ios --profile production` (EAS handles distribution certificates, provisioning profiles, and APNs push key automatically).
   - Submit to TestFlight via `eas submit --platform ios --profile production` and test on physical iPhones (iOS 17/18+).
3. **App Store Review Compliance Checklist**
   - **Guideline 5.1.1(v) Account Deletion**: Already built in `apps/mobile/app/settings/privacy.tsx` — verify it deletes the live Supabase Auth user cleanly.
   - **Guideline 4.8 Sign in with Apple**: Not required if using only email/password; **mandatory** if Google/Facebook/WeChat social login is added later.
   - **Guideline 2.1 App Completeness**: Provide a dedicated **demo buyer account** and **demo partner account** in App Review Notes so Apple reviewers can test bookings, quotes, favorites, and the Partner Portal without friction.
   - **App Privacy Nutrition Labels**: Match the exact data collected (Contact Info, Location When In Use, User Content, Identifiers).
   - **Store Screenshots**: Required for 6.9"/6.7" iPhone (and 13" iPad since `supportsTablet: true` in `app.config.ts`).

---

### Phase D — China-Specific Distribution & Field Launch
**Goal:** Serve African buyers and residents physically located inside Guangdong where Google Play is blocked.

1. **Official Signed Android APK Download Page**
   - Host the latest production-signed `.apk` (built with `production` HTTPS API, NOT local LAN) on a clean download page (`https://afrolink.app/download`) with version badge and SHA-256 checksum, plus a QR code printable on flyers/cards in Guangzhou & Foshan markets.
   - Keep **Expo EAS OTA Updates** (`production` channel) enabled for instant JS/UI hotfixes without forcing full APK re-downloads.
2. **Partner Onboarding & Data Freshness Operations**
   - Onboard the first 20–30 verified partners (freight forwarders, sourcing agents, interpreters, hotels, African restaurants) via the Partner Portal with real KYB documents and real WeChat QR codes.
   - Establish a weekly Admin ops routine to verify open/closed status, tariff changes, and respond to user reports within 24 hours.

---

## 5. Pre-Launch Go / No-Go Checklist

- [ ] **Git & CI:** Code pushed to private GitHub/GitLab repo; CI runs `typecheck` + `test` on PRs.
- [ ] **Domain & HTTPS:** `afrolink.app` (Web/PWA) and `admin.afrolink.app` (Admin) live over HTTPS with valid TLS.
- [ ] **Production Env:** `AFROLINK_ENV=production`, `AFROLINK_DATABASE_MODE=postgres`, `AFROLINK_AUTH_MODE=supabase`, `AFROLINK_STORAGE_MODE=supabase`, real encryption & webhook keys set.
- [ ] **Live Providers:** Resend/SMTP email working (test booking → admin inbox), FCM v1 + APNs push credentials configured in EAS, Mapbox/map key active, Sentry capturing errors.
- [ ] **Database & Security:** Supabase RLS verified on all tables, daily backups enabled, `POST /me/delete` deletes real user records + auth account.
- [ ] **Legal & Content:** Real company info & support email in Privacy Policy / CGU / Mentions Légales; web account-deletion page live; remaining pilot freight forwarders updated with `cityRates` + WeChat QRs.
- [ ] **Google Play Store:** Production `.aab` built without cleartext HTTP, Data Safety & Privacy forms completed, closed test (if personal account) passed, live on Play Store.
- [ ] **Apple App Store:** Production `.ipa` tested on TestFlight, App Review demo accounts provided, App Privacy labels filled, approved & live on App Store.
- [ ] **China Android Fallback:** Production-signed `.apk` published on `https://afrolink.app/download` (not committed to git).
