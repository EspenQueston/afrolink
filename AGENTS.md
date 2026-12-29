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

## 3. Accommodation / Hotel & Restaurant Listing Detail Pages
- **Header Badges (Max 4 Green Pills Only, All Colors Combined):** Display ONLY green highlight badges directly below the hotel/apartment or restaurant name (e.g., property type / Halal, Foreign Passport OK / Private B2B Room, trust badge, distance), **strictly capped at 4 maximum** on both Web/PWA (`apps/web/components/accommodation-detail-view.tsx`, `apps/web/components/restaurant-detail-view.tsx`) and Mobile App (`apps/mobile/app/listings/[slug].tsx`). Never display dark/black amenity or cuisine tag pills with grey text.
- **No Mobile Header Description:** Keep the Mobile hotel and restaurant header cards identical to PWA (expandable title + inline rate + ≤ 4 green badges) with no paragraph description.
- **Room Cards Parity (Mobile = PWA):** Use the PWA vertical room card layout (full-width top image, title + area pill, specs, green tags, divider + price & Book button) on Mobile (`apps/mobile/src/components/mobile-accommodation-section.tsx`) instead of a compact horizontal list row.
- **Zero Grey Filler Copy:** Omit grey deposit/caution prose under *Hotel Policies* and omit grey empty-state review prompts (e.g. *"Soyez le premier acheteur connecté à noter ce lieu"*).
