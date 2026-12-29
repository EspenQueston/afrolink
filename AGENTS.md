# AfroLink — Project Engineering & UI Rules

These rules apply globally to all existing and future features across **Web Desktop, PWA, Mobile App, and Admin Panel**.

## 1. Freight / Cargo Listing Detail Pages
- **Single Estimator Only:** Keep ONLY the unified **`Estimateur Fret` (`Freight Estimator`)** on freight/cargo detail pages (`apps/web/components/freight-detail-view.tsx` and `apps/mobile/src/components/mobile-freight-section.tsx`).
- **Never reintroduce `Simulateur Produit` (`Quick Product Estimate`):** It is redundant with `Estimateur Fret` and must remain permanently removed for all existing and future freight listings.
- **Tariff Filters:** Use horizontal dropdowns (Country, City, Transport Mode) across Desktop, PWA, and Mobile.

## 2. Branding & UI Craft
- Follow the strict 5-color AfroLink palette (`#064E3B`, `#F59E0B`, `#0B1F17`, `#F3F5EE`, `#FFFFFF`).
- Keep UI crisp and developer-crafted (avoid verbose AI-style text blocks).
- **Admin Panel:** Never add grey descriptive subtitles beneath white bold section titles or KPI headings.
- **Security copy:** Never expose raw cipher names (`AES-256`, `AES-256-GCM`) on the frontend; display `"Conversation chiffrée"` / `"Encrypted conversation"`.
- **Settings:** Do not display a `"Moyens de paiement"` / `"Payment methods"` entry in user Settings (Partner billing lives in Partner Studio).
- **Mobile-first parity:** Every user-facing feature change must be mirrored across Web/PWA and the native Mobile App.
- **Truncated Titles (`...`) Always Expandable:** Whenever any structure name (hotel, cargo, restaurant, market, sourcing, interpreter, office, room) is truncated with `...` on Web/PWA or Mobile App, use `ExpandableTitle` so tapping/clicking smoothly unfolds the full name inline and toggles back cleanly.

## 3. Listing Detail Pages (Hotels, Restaurants, Interpreters, Sourcing & General)
- **Header Badges (Strict Max 4 Total — ALL Colors Combined):** Never display more than **4 badges total** (green, white, black, amber combined) directly below any structure title on Web/PWA or Mobile App. Never display dark/black amenity or cuisine tag strips below hotel/restaurant/interpreter/sourcing headers.
- **No Mobile Header Description:** Keep Mobile header cards clean and 1:1 with PWA (expandable title + inline key rate + ≤ 4 badges) with no paragraph description.
- **iPhone SE (375px) Zero-Overflow Grid:** Always use `grid-cols-[minmax(0,1fr)]` + `min-w-0` + `overflow-hidden` on detail view layouts and cards so narrow viewports never overflow horizontally.
- **Dark Mode Contrast (Mobile):** Never hardcode dark `#064E3B` text/icons on dark backgrounds; always use `#34D399` (`tc.emerald`) in dark mode and `#064E3B` in light mode.
- **No Redundant Direct-Message Accordion:** Never display the legacy `"Envoyer un message direct ▾"` / `"Send a direct message ▾"` inline form on listing detail pages (Web/PWA or Mobile); all messaging routes cleanly through the encrypted **Messagerie directe** chat + WhatsApp / WeChat + dedicated booking/quote CTAs.
- **Dedicated Views for All 7 Verticals:** Hotels, Restaurants, Freight/Cargo, Interpreters, Sourcing, Offices (`offices`), and B2B Advisory (`business_services`) all use dedicated interactive views with 1:1 Mobile = PWA parity and Desktop 2-column sticky sidebars.
- **Room Cards Parity (Mobile = PWA):** Use the PWA vertical room card layout (full-width top image, title + area pill, specs, green tags, divider + price & Book button) on Mobile (`apps/mobile/src/components/mobile-accommodation-section.tsx`) instead of a compact horizontal list row.
- **Zero Grey Filler Copy:** Omit grey deposit/caution prose under *Hotel Policies* and omit grey empty-state review prompts (e.g. *"Soyez le premier acheteur connecté à noter ce lieu"*).
