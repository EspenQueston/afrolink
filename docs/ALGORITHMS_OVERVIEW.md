# AfroLink — Inventaire Complet des Algorithmes & Impact KYB

> Dernière mise à jour : 2026-12-25 · Plateforme AfroLink (Guangdong B2B Discovery, Freight, Sourcing, Interpreters, Hotels & Restaurants)

---

## 1. Impact direct du KYB & de l’Assignation Partenaire sur les Algorithmes

Lorsque l’administrateur approuve un dossier KYB (ou assigne directement une fiche existante à un partenaire depuis **Places**), la plateforme met immédiatement à jour `listing.organizationId` et `listing.trustStatus` :

1. **Sponsorisation (`AdRank B2B`)** :
   - Le multiplicateur de qualité (`qualityScore`) privilégie les partenaires vérifiés (`identity_checked` / `performance_observed`). Une fiche non vérifiée ne peut pas écraser une fiche vérifiée simplement en surenchérissant.
   - **Évolution recommandée** : auto-pause automatique d’une campagne dès que `verificationExpiresAt` du dossier KYB est dépassé, jusqu’au renouvellement annuel.
2. **Affichage sur Explore (Cargos, Interprètes, Hôtels, Restaurants, Marchés)** :
   - Le tri organique classe les fiches par niveau de confiance (`performance_observed` > `identity_checked` > `location_checked` > `claimed` > `unclaimed`). Dès validation KYB, la fiche remonte dans Explore et la messagerie bascule en routage partenaire exclusif.
   - **Évolution recommandée** : ajouter un bonus de complétude de fiche (photo de couverture réelle, horaires/jours confirmés, grille tarifaire complète).
3. **Auto-Assignation Hybride des Devis B2B** :
   - Un partenaire fraîchement validé KYB entre automatiquement dans le pool éligible d’auto-assignation (si son solde crédits couvre le coût du lead), tandis qu’un dossier rejeté ou suspendu est exclu.

---

## 2. Liste de tous les algorithmes implémentés sur AfroLink

### 1. AdRank B2B (Sponsorisation & Campagnes)
- **Emplacement** : `packages/domain/src/ad-rank.ts` · Explore Web/PWA, Application Mobile & Admin Campaigns
- **Fonctionnement actuel** :
  - Calcule un score composite : `Score = Bid × Quality × Relevance × Pacing`.
  - **Frequency Cap** : limite le nombre d’impressions par utilisateur/session.
  - **Budget Pacing** : lisse la consommation du budget journalier pour éviter l’épuisement dès le matin.
  - **Anti-fraude** : `trackingToken` signé HMAC obligatoire + déduplication des clics sur 30 minutes.
- **Données manquantes pour optimiser encore** :
  - **pCTR (CTR prédit)** appris sur l’historique réel par catégorie × ville (aujourd’hui basé sur un prior bayésien).
  - Auto-pause liée à l’expiration KYB (`verificationExpiresAt`).
  - A/B testing de créatives et enchère cible (Target CPA).

### 2. Auto-Assignation Hybride des Devis B2B
- **Emplacement** : `packages/domain/src/b2b-matching.ts` · Backend Requests & Admin Panel
- **Fonctionnement actuel** :
  - Score multicritère combinant : ville Guangdong, catégorie/spécialité, niveau KYB, note moyenne bayésienne, taux de réponse et solde crédits ≥ coût du lead.
  - Si le score franchit le seuil de confiance sans ambiguïté → **assignation automatique**.
  - En cas d’ambiguïté ou d’écart trop faible → **bascule en mode manuel** avec notification dans l’Admin Panel + alerte email.
- **Données manquantes pour optimiser encore** :
  - **SLA médian réel** calculé depuis les horodatages de réponse dans la messagerie chiffrée.
  - **Taux de conversion réel (`won / accepted`)** pour valoriser les partenaires qui concluent réellement.
  - **Charge courante** (nombre de devis ouverts simultanément par partenaire).

### 3. Optimiseur d’Itinéraire Guangdong (TSP 2-Opt)
- **Emplacement** : `packages/domain/src/itinerary-optimizer.ts` · Page Itinéraire (Web/PWA & Mobile)
- **Fonctionnement actuel** :
  - Regroupe les arrêts sélectionnés par ville/quartier, calcule les distances géodésiques (Haversine), puis optimise l’ordre de visite via **Plus Proche Voisin + amélioration locale 2-Opt**.
  - Génère un planning horaire réaliste incluant durée de visite et temps de déplacement.
- **Données manquantes pour optimiser encore** :
  - **Temps de trajet réels trafic/métro** (API Amap/Gaode ou matrice métro Guangzhou/Shenzhen/Foshan).
  - **Contraintes de jours de fermeture** (`isClosed` par jour de la semaine, désormais saisi dans l’Admin Panel).

### 4. Calculateur & Filtrage Tarifaire Fret (Multi-Pays / Devise unique)
- **Emplacement** : `packages/domain` (`resolveTariffsForSelection`, `estimateFreightQuote`) · Fiches Fret Web/PWA & Mobile
- **Fonctionnement actuel** :
  - Filtre strictement `Pays → Ville → Mode de transport` (`Air Cargo`, `Express`, `Sea LCL`) en **une seule devise par pays** (`FCFA`, `USD`, `EUR`, etc.).
  - Applique les minima facturables (`minWeightKg`, `minVolumeCbm`), les frais de dossier (`docFeeUsd`) et calcule l’estimation instantanée par type de produit.
- **Données manquantes pour optimiser encore** :
  - **Poids volumétrique aérien** (`L × l × H / 6000`) comparé automatiquement au poids réel.
  - **Taux de change live** (CNY / USD / XAF / XOF) synchronisés quotidiennement.

### 5. Orchestrateur d’Affichage des Prompts Notifications (Backoff)
- **Emplacement** : `apps/web/components/notification-prompt-banner.tsx` & Mobile native prompt
- **Fonctionnement actuel** :
  - Évite toute superposition entre la demande d’activation des notifications et la bannière Nouveautés.
  - Applique un backoff progressif après refus et synchronise immédiatement l’état d’activation Web Push (VAPID) et natif.
- **Données manquantes pour optimiser encore** :
  - **Déclenchement sur signal d’intention** (juste après un premier favori, un devis ou un message envoyé, pour maximiser l’opt-in).

### 6. Routage Messagerie 3 Cas (Exclusif Partenaire vs AfroLink Desk)
- **Emplacement** : `apps/web/lib/chat-service.ts` · Web/PWA, Mobile & Admin Messaging
- **Fonctionnement actuel** :
  - Fiche revendiquée (`organizationId != null`) → routage **strictement exclusif** au partenaire (isolé de l’Admin Messaging).
  - Fiche non revendiquée ou Marché → routage vers **AfroLink Messaging Desk** (Admin Panel) avec réponses rapides FAQ (`/shortcut`).
- **Données manquantes pour optimiser encore** :
  - Routage par langue (FR / EN / ZH) vers les opérateurs dédiés et alerte d’escalade si un partenaire ne répond pas sous 24h.

### 7. Ranking & Filtres Multi-Facettes du Catalogue Explore
- **Emplacement** : `packages/database/src/repositories.ts` · Explore Web/PWA & Mobile
- **Fonctionnement actuel** :
  - Filtre par ville, catégorie, recherche texte et statut publié, injecte les slots sponsorisés AdRank et trie par niveau de confiance + fraîcheur de vérification.
- **Données manquantes pour optimiser encore** :
  - **Score de complétude de fiche** (photos réelles, tarifs à jour, horaires confirmés).
  - **Personnalisation légère** selon la ville ou la catégorie la plus consultée par l’utilisateur.
