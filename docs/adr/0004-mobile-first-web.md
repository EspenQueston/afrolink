# ADR-0004 : Web « mobile-first » — application sur téléphone, site d’information sur ordinateur

- **Statut** : Accepté
- **Date** : 2026-11-28

## Contexte
La plupart des utilisateurs d’AfroLink (commerçants, entrepreneurs et voyageurs d’affaires africains à Guangzhou et Foshan) utilisent leur téléphone. L’application mobile (`apps/mobile`, Expo) est le produit principal. Jusqu’ici, le web affichait le même écran « explorer » sur tous les appareils.

## Décision
1. **Téléphone** : l’expérience web reproduit l’application (`AppShell`) : barre supérieure compacte, onglets en bas, colonne au format téléphone. Un bandeau « Installer l’application » (fermable, il revient après 3 jours) pousse vers l’app native. `/fr` et `/en` redirigent vers `/fr/app` et `/en/app`.
2. **Ordinateur et tablette** : `/fr` et `/en` sont un **site d’information** (`SiteShell`) : proposition de valeur, fonctionnement, services, adresses vérifiées (données réelles), modèle de confiance, partenaires, à propos, FAQ, avec des appels à télécharger l’app (boutons et QR code). La version web de l’app reste accessible (`/fr/app`).
3. **Choix de la vue** : `middleware.ts` décide par requête (`lib/device.ts`) d’après le *user agent* (téléphones = app ; tablettes et ordinateurs = site). `?view=site|app` force le choix, mémorisé dans le cookie `afl_view`. Le layout reçoit la décision via l’en-tête `x-afl-view`. Les pages sont rendues par requête (`Cache-Control: private, no-store`).
4. **Installation** : `/fr/download` affiche d’abord l’option adaptée à l’appareil :
   - Android : APK direct, sans Google Play, car le Play Store n’est pas disponible en Chine ;
   - iPhone : « Sur l’écran d’accueil », en attendant une build iOS ;
   - web installable : `beforeinstallprompt`.
   Le manifeste PWA démarre sur `/fr/app`. Les liens sont configurables : `NEXT_PUBLIC_ANDROID_APK_URL`, `NEXT_PUBLIC_PLAY_STORE_URL` et `NEXT_PUBLIC_APP_STORE_URL` (`lib/app-links.ts`).
5. **Textes** : tous les textes du site et des invites sont dans `@afrolink/i18n` (`marketing.ts`), en français et en anglais, rédigés d’après le cahier des charges, sans chiffres ni témoignages inventés.

## Conséquences
- Le référencement porte sur le site d’information, les fiches et les guides (`hreflang`, sitemap avec `/app` et `/download`).
- Toute nouvelle page web doit fonctionner dans les deux habillages. Les écrans « app » doivent rester visuellement proches de l’application Expo.
- `NEXT_PUBLIC_WEB_URL` doit être l’adresse publique du site : le QR code y pointe.
