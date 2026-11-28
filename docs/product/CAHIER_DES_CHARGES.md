# Cahier des charges complet — Plateforme AfroLink

> Document de référence fourni par le porteur du projet (enregistré le 2026-11-28).
> Il contient deux parties :
> 1. le cahier des charges complet (sections 1 à 26) ;
> 2. l'addendum « Recommandation finale de stack », qui **remplace** les choix des sections 7, 8 et 26 lorsqu'ils divergent (notamment le backend NestJS au lieu de Supabase comme socle obligatoire).
>
> Les renvois de type `[^1]` correspondent aux sources du document d'origine ; leurs définitions n'étaient pas incluses dans la version transmise.

## Synthèse exécutive

AfroLink doit être développé comme une plateforme de découverte locale, de confiance et de mise en relation destinée principalement aux voyageurs d’affaires, commerçants, entrepreneurs et résidents africains à Guangzhou et Foshan. Le produit ne doit pas devenir une place de marché transactionnelle au lancement : sa responsabilité principale consiste à référencer des lieux et prestataires fiables, qualifier les demandes, transmettre les prospects avec consentement et mesurer la performance commerciale.

L’architecture recommandée est un **monorepo TypeScript** comprenant trois applications : une application mobile React Native avec Expo, un site web/PWA public avec Next.js et un back-office Next.js. Expo prend officiellement en charge les monorepos basés sur les workspaces npm, pnpm, Yarn ou Bun, tandis qu’Expo Router apporte un routage par fichiers avec navigation native. Le socle backend recommandé pour le MVP est Supabase : PostgreSQL, authentification, stockage, fonctions serveur et politiques Row Level Security, avec une couche de services TypeScript interdisant aux clients d’exécuter les opérations privilégiées.[^1][^2][^3][^4][^5]

La livraison est divisée en quatre étapes : cadrage et prototype, MVP opérationnel, pilote contrôlé à Guangzhou/Foshan, puis industrialisation. La priorité absolue n’est pas la quantité de fonctionnalités, mais la qualité des données, la traçabilité des mises en relation, la modération et la preuve de retour sur investissement pour les partenaires.

## 1. Objet du projet

### 1.1 Finalité

AfroLink doit réduire le temps perdu et le risque rencontré par une personne recherchant un marché, un logement, un bureau, un interprète, un transitaire, un agent de sourcing, un restaurant ou un accompagnement professionnel dans le corridor Guangzhou–Foshan.

La plateforme doit permettre de :

- Découvrir des lieux et services par ville, quartier, catégorie et proximité.
- Consulter des fiches structurées et multilingues.
- Distinguer les informations publiques, les identités contrôlées et les performances observées.
- Enregistrer des favoris et constituer un parcours de déplacement ou de sourcing.
- Contacter un prestataire via WhatsApp, WeChat, téléphone ou formulaire qualifié.
- Soumettre une demande de devis ou d’assistance.
- Limiter la transmission d’une demande à un nombre accepté de partenaires.
- Mesurer le traitement d’une demande jusqu’aux statuts « contacté », « devis envoyé », « gagné » ou « perdu ».
- Donner aux partenaires un tableau de bord commercial.
- Donner à l’équipe AfroLink un back-office complet de validation, modération et pilotage.

### 1.2 Positionnement

AfroLink est :

- Un annuaire éditorial spécialisé.
- Un système de confiance graduée.
- Un moteur de recherche local multilingue.
- Un système de génération et de qualification de prospects.
- Un média de guides pratiques et de campagnes sponsorisées contrôlées.

AfroLink n’est pas, dans le MVP :

- Un établissement de paiement ou de change.
- Une banque ou un intermédiaire financier.
- Une plateforme de réservation avec encaissement.
- Un cabinet juridique ou une agence d’immigration.
- Une garantie de résultat commercial.
- Une messagerie complète remplaçant WhatsApp ou WeChat.
- Un réseau social généraliste.

## 2. Hypothèses de cadrage

Le présent cahier des charges retient les hypothèses suivantes :

- Zone pilote : Guangzhou et Foshan.
- Langues initiales : français et anglais ; portugais en phase suivante ; chinois simplifié pour les interfaces partenaires et l’administration si l’équipe locale l’exige.
- Utilisateurs principaux : visiteurs d’affaires, commerçants, entrepreneurs, résidents et étudiants africains.
- Partenaires initiaux : transitaires, agents de sourcing, interprètes, coworkings, agences immobilières, hôtels, restaurants et prestataires d’accompagnement d’entreprise.
- Modèle économique initial : profils professionnels, crédits pour demandes qualifiées et campagnes sponsorisées.
- Contact externe autorisé : WhatsApp, WeChat, téléphone et e-mail, avec identifiant de suivi AfroLink.
- Paiement des abonnements et crédits : facturation B2B hors application au MVP ; l’intégration de paiement ne doit intervenir qu’après validation juridique, comptable et commerciale.
- Les estimations de délai et de budget présentées plus loin constituent des fourchettes de planification, non des devis contractuels.

## 3. Parties prenantes

| Partie prenante | Responsabilités | Décisions attendues |
| --- | --- | --- |
| Direction produit | Vision, priorités, validation du périmètre | Arbitrage MVP, modèle économique, KPI |
| Product Owner | Backlog, critères d’acceptation, coordination | Acceptation des fonctionnalités |
| Équipe technique | Architecture, développement, sécurité, exploitation | Choix techniques et qualité |
| Équipe opérations | Vérification des fiches et partenaires | Validation, suspension, mise à jour |
| Équipe commerciale | Acquisition et suivi des partenaires | Offres, tarifs, renouvellements |
| Équipe éditoriale | Guides, traductions, cohérence des données | Publication et actualisation |
| Support/modération | Signalements, litiges, demandes utilisateurs | Escalade et résolution |
| Conseils juridique et conformité | PIPL, contrats, mentions, consentements | Feu vert de lancement et transferts de données |
| Utilisateurs finaux | Recherche, favoris, demandes, évaluations | Retours et signalements |
| Prestataires | Réponse aux demandes, mise à jour du profil | SLA, statut des prospects, abonnement |

## 4. Personas et droits

### 4.1 Visiteur non authentifié

Peut rechercher, filtrer, consulter les fiches publiques et guides, changer de langue et ouvrir un itinéraire externe. Il ne peut pas publier d’avis, enregistrer durablement des favoris ni soumettre une demande qualifiée sans vérification de contact.

### 4.2 Utilisateur authentifié

Peut gérer son profil, enregistrer des favoris, construire un parcours, soumettre et suivre des demandes, choisir les canaux de contact, signaler une fiche, recevoir des notifications et publier un avis après une interaction traçable.

### 4.3 Représentant partenaire

Peut revendiquer une organisation, fournir des justificatifs, modifier les informations proposées, gérer les canaux de contact, consulter les statistiques autorisées, recevoir ou refuser des demandes, mettre à jour leur statut et gérer son offre commerciale.

### 4.4 Vérificateur

Peut examiner les dossiers, demander des compléments, confirmer les différents niveaux de contrôle, définir une date d’expiration et laisser une note interne. Il ne peut pas modifier les prix ni les permissions administrateur.

### 4.5 Modérateur

Peut traiter les contenus, avis et signalements, masquer provisoirement une fiche, appliquer une sanction selon une politique documentée et conserver une piste d’audit.

### 4.6 Commercial

Peut gérer le pipeline partenaire, les offres, abonnements externes, crédits, campagnes et rapports commerciaux. L’accès aux données personnelles des utilisateurs doit être limité au strict nécessaire.

### 4.7 Administrateur

Dispose des droits de configuration et d’administration, attribués nominativement et protégés par authentification forte. Toute opération sensible doit être journalisée.

## 5. Périmètre fonctionnel

### 5.1 Authentification et compte

Fonctions obligatoires :

- Connexion par e-mail et lien magique ou code à usage unique.
- Option téléphone/OTP si le fournisseur choisi fonctionne de manière fiable dans les pays ciblés et en Chine.
- Profil minimal : nom d’affichage, langue, pays, canal préféré.
- Consentements versionnés et horodatés.
- Déconnexion de toutes les sessions.
- Export et demande de suppression du compte.
- Gestion des notifications par type.
- Blocage et contrôle de débit contre les abus.

Les données demandées doivent être limitées. Le passeport, la pièce d’identité ou les documents professionnels ne doivent jamais être stockés dans le profil utilisateur ordinaire.

### 5.2 Catalogue de lieux et services

Catégories initiales :

- Marchés et centres commerciaux spécialisés.
- Hôtels et hébergements professionnels.
- Bureaux, coworkings et salles de réunion.
- Restaurants, cafés et lieux communautaires.
- Transitaires et logistique.
- Agents d’achat et sourcing.
- Interprètes et accompagnateurs.
- Services aux entreprises.

Chaque fiche doit inclure selon sa catégorie :

- Nom officiel et nom courant.
- Slug public unique.
- Catégorie et sous-catégories.
- Ville, district, adresse en chinois et adresse traduite.
- Coordonnées géographiques.
- Station ou repère proche.
- Horaires structurés et exceptions.
- Description éditoriale multilingue.
- Produits ou services proposés.
- Langues parlées.
- Fourchette indicative de prix, si vérifiable.
- Photos contrôlées et crédits/licences.
- Canaux de contact.
- Niveau de confiance et date du dernier contrôle.
- Mentions sponsorisées, le cas échéant.
- Date de dernière mise à jour.
- Boutons de signalement et de suggestion de correction.

Les pages web publiques doivent inclure des données structurées adaptées. Google indique que le balisage `LocalBusiness` peut décrire notamment le nom, l’adresse, les coordonnées, le téléphone et les horaires ; les données doivent être validées avec les outils de résultats enrichis et rester accessibles à l’indexation.[^6][^7]

### 5.3 Recherche et filtres

Le moteur doit proposer :

- Recherche plein texte sur nom, description, alias, produits, services et quartiers.
- Filtres par catégorie, ville, district, langues, statut de contrôle, ouverture et budget indicatif.
- Tri par pertinence, proximité, popularité utile et mise à jour récente.
- Autocomplétion contrôlée.
- Historique récent sur l’appareil, avec consentement si synchronisé.
- État vide utile et suggestions de reformulation.
- Gestion des fautes de frappe et des variantes linguistiques.

Pour le MVP, PostgreSQL Full Text Search et `pg_trgm` suffisent si le catalogue reste maîtrisé. Meilisearch doit être ajouté seulement lorsque les tests montrent que la pertinence multilingue, les facettes ou la tolérance aux fautes deviennent insuffisantes ; sa tolérance aux fautes est configurable par longueur de mot, attribut et type de valeur.[^8][^9]

### 5.4 Carte et proximité

Fonctions :

- Affichage liste/carte synchronisé.
- Vue d’une fiche sur carte.
- Distance approximative depuis la position autorisée ou un point choisi.
- Ouverture dans une application cartographique externe.
- Regroupement visuel des marqueurs à forte densité.
- Aucun suivi continu de position dans le MVP.

La base utilisera PostGIS et un index GiST. L’opérateur de distance PostGIS peut effectuer des recherches de plus proches voisins assistées par index, adaptées à la sélection des lieux proches.[^10][^11]

Le fournisseur de carte doit être validé pour l’usage réel en Chine continentale, notamment en matière de disponibilité, de licence, de système de coordonnées et de conditions de publication. Cette décision ne doit pas être figée sans prototype réseau sur place.

### 5.5 Favoris et parcours

L’utilisateur peut :

- Ajouter ou retirer un favori.
- Classer les favoris dans des listes.
- Créer un « Sourcing Trip » avec titre, dates et étapes.
- Réordonner les étapes.
- Ajouter une note privée.
- Partager un lien en lecture seule.
- Télécharger les données essentielles pour consultation limitée hors connexion.

Le calcul d’itinéraire multimodal complet n’est pas exigé au MVP. La plateforme construit l’ordre des visites et ouvre l’outil cartographique choisi.

### 5.6 Demandes qualifiées

Types initiaux : sourcing, fret, interprétation, bureau, logement professionnel et accompagnement d’entreprise.

Cycle de vie :

1. Brouillon.
2. Coordonnées vérifiées.
3. Consentement de transmission enregistré.
4. Qualification automatique ou manuelle.
5. Mise en correspondance avec un ou deux partenaires.
6. Acceptation ou expiration.
7. Contact établi.
8. Devis envoyé.
9. Gagné, perdu, annulé ou invalide.
10. Retour utilisateur et partenaire.

Champs communs : besoin, catégorie, ville, date, budget, langue, délai, canal préféré et commentaire. Les formulaires doivent ajouter des champs métier : poids/volume/destination pour le fret, langues/dates pour l’interprétation, surface/durée pour les bureaux, type de société et besoin déclaré pour l’accompagnement.

Règles obligatoires :

- Consentement explicite et versionné avant partage.
- Affichage du nombre maximal de partenaires destinataires.
- Aucune transmission massive.
- Vérification du contact avant distribution.
- Identifiant de demande inséré dans les messages préremplis.
- Politique objective d’invalidation et de remboursement de crédits.
- Masquage des coordonnées avant acceptation si nécessaire.
- Journal des changements de statut.

### 5.7 Partenaires et vérification

Le workflow doit distinguer :

- `unclaimed` : fiche non revendiquée.
- `claimed` : représentant identifié.
- `identity_checked` : identité et existence légale contrôlées.
- `location_checked` : adresse ou présence contrôlée.
- `performance_observed` : qualité de réponse observée.
- `suspended` : accès ou visibilité suspendus.
- `expired` : contrôle à renouveler.

Les preuves documentaires seront stockées dans un espace privé, chiffré, avec accès par URL signée de courte durée. Les informations publiques n’exposeront jamais les documents bruts.

Chaque décision de vérification doit contenir : vérificateur, date, méthode, résultat, motif, expiration et pièces consultées. Un badge commercial ne doit jamais se confondre avec un niveau de contrôle.

### 5.8 Avis et signalements

Un avis ne peut être publié qu’après un événement traçable : demande transmise, contact enregistré ou scan QR partenaire. L’avis comporte une note facultative, des critères structurés et un commentaire modéré.

Fonctions nécessaires :

- Détection de doublons et fréquence anormale.
- File de modération.
- Droit de réponse du partenaire.
- Statut public « interaction vérifiée ».
- Signalement par catégorie.
- Possibilité de masquer sans supprimer pour préserver l’audit.
- Procédure d’appel interne.

### 5.9 Contenu éditorial

Le CMS doit gérer :

- Guides de ville et quartiers.
- Guides marchés et salons.
- Conseils logistiques et sourcing.
- FAQ pratiques.
- Articles sponsorisés clairement identifiés.
- Auteur, relecteur, langue, version, date de contrôle et date d’expiration.
- Liens vers les fiches internes.
- Brouillon, relecture, planification, publication et archivage.

Le web doit publier des URL distinctes et stables par langue et utiliser `hreflang` pour signaler les versions équivalentes aux moteurs de recherche.[^12][^13]

### 5.10 Monétisation B2B

Le système doit prendre en charge, sans encaissement in-app obligatoire au MVP :

- Offres Starter, Verified, Growth et Business.
- Abonnements saisis ou synchronisés depuis la facturation.
- Portefeuille de crédits.
- Débit de crédits par type de demande.
- Annulation ou restitution selon règles.
- Promotions et période d’essai.
- Campagnes sponsorisées par période et emplacement.
- Factures ou références externes.
- Rapport de performance partenaire.

Le classement organique doit rester distinct du sponsoring. Toute insertion commerciale porte le libellé « Sponsorisé » et ne modifie pas le statut de confiance.

### 5.11 Notifications

Canaux :

- Notifications push mobile.
- Notifications web push lorsque prises en charge.
- E-mail transactionnel.
- WhatsApp/WeChat seulement via intégrations conformes ou action explicite de l’utilisateur.

Événements : compte, demande reçue, acceptation, expiration, changement de statut, réponse partenaire, renouvellement de vérification, signalement traité et campagne ciblée avec consentement.

La PWA Next.js peut intégrer manifest, HTTPS, service worker et web push ; Next.js documente ces mécanismes ainsi que la nécessité de sécuriser le service worker et les en-têtes.[^14][^15]

### 5.12 Administration

Le back-office doit inclure :

- Tableau de bord KPI.
- CRUD contrôlé des catégories, villes, districts, fiches et guides.
- File de revendication et vérification.
- Gestion des médias et traductions.
- File de modération et signalements.
- Gestion des demandes et affectations.
- CRM partenaire léger.
- Abonnements, crédits, campagnes et facturation externe.
- Gestion des rôles et permissions.
- Journal d’audit filtrable.
- Import/export CSV avec validation et prévisualisation.
- Configuration des taxonomies, modèles de notification et règles d’expiration.

## 6. Exigences non fonctionnelles

### 6.1 Performance

Objectifs contractuels proposés :

- API de lecture simple : p95 inférieur à 500 ms hors réseau utilisateur.
- Recherche : p95 inférieur à 800 ms sur le catalogue pilote.
- Écrans principaux mobiles interactifs rapidement sur appareil Android milieu de gamme.
- Images redimensionnées, compressées et servies dans des formats modernes.
- Pagination par curseur pour les flux importants.
- Cache contrôlé des données publiques et invalidation à la publication.
- Chargement différé des cartes et galeries.

### 6.2 Disponibilité et continuité

- Objectif MVP : 99,5% mensuel hors maintenance annoncée.
- Sauvegardes automatiques et procédure de restauration testée.
- RPO proposé : 24 heures au MVP, puis 4 heures pour les données commerciales critiques.
- RTO proposé : 8 heures au MVP, puis 2 heures après industrialisation.
- Mode dégradé : consultation du cache local et message explicite si les fonctions réseau sont indisponibles.

### 6.3 Accessibilité

- Référence WCAG 2.2 niveau AA pour le web.
- Navigation clavier complète du back-office.
- Cibles tactiles suffisamment grandes.
- Contrastes contrôlés.
- Libellés accessibles, ordre de lecture et alternatives textuelles.
- Prise en charge des tailles de police du système mobile.

### 6.4 Internationalisation

- Aucun texte d’interface en dur.
- Clés de traduction versionnées.
- Contenu métier séparé par langue, avec statut de traduction.
- Formats de date, heure, nombre et téléphone localisés.
- Recherche par alias et translittérations.
- Fallback de langue explicite.

### 6.5 Observabilité

- Journalisation structurée avec `request_id`, `user_id` pseudonymisé, version et environnement.
- Suivi des erreurs web et mobile.
- Traces des fonctions critiques.
- Alertes sur erreurs, lenteurs, échec de notification et saturation.
- Tableau de bord produit séparé des journaux techniques.

Sentry fournit une intégration spécifique Expo couvrant React Native, Expo Router, les mises à jour Expo et les source maps ; les secrets d’authentification ne doivent pas être commis dans Git.[^16][^17]

## 7. Architecture cible

### 7.1 Vue logique

```
Utilisateurs mobiles              Visiteurs web              Équipe AfroLink
        │                              │                           │
        ▼                              ▼                           ▼
React Native + Expo            Next.js Web/PWA             Next.js Admin
        └───────────────┬──────────────┴──────────────┬───────────┘
                        ▼                             ▼
                 Couche services/API          Tâches asynchrones
                        │                             │
          ┌─────────────┼──────────────┬──────────────┤
          ▼             ▼              ▼              ▼
     PostgreSQL      Auth/RLS       Storage        Notifications
      + PostGIS                                      + e-mail
          │
          ▼
 Recherche PostgreSQL, puis Meilisearch si nécessaire
```

### 7.2 Style architectural

Le MVP utilisera un **monolithe modulaire**, non des microservices. Les domaines restent séparés dans le code et les tables, mais sont déployés comme un nombre limité de services. Ce choix réduit le coût opérationnel et permet d’extraire ultérieurement la recherche, les notifications ou la distribution de demandes si le trafic et l’équipe le justifient.

### 7.3 Frontières de sécurité

- Les données publiques sont accessibles en lecture selon politiques explicites.
- Les opérations personnelles utilisent le jeton de l’utilisateur et les politiques RLS.
- Les opérations privilégiées passent par une fonction serveur vérifiant rôle, entrée et contexte.
- La clé `service_role` n’est jamais embarquée dans le web public ni l’application mobile.
- Les documents privés utilisent des buckets privés et des URL signées.
- Les webhooks vérifient signature, idempotence et horodatage.

Supabase recommande de combiner privilèges PostgreSQL et RLS pour tous les objets exposés, ainsi que de tester les politiques d’autorisation par opération et par rôle.[^5][^1]

## 8. Stack recommandée

| Couche | Technologie | Justification |
| --- | --- | --- |
| Langage | TypeScript strict | Types partagés, recrutement JavaScript, réduction des incohérences |
| Monorepo | pnpm workspaces + Turborepo | Dépendances centralisées, cache CI, packages partagés |
| Mobile | React Native + Expo + Expo Router | Deux plateformes, routage fichiers, builds et mises à jour contrôlés |
| Web/PWA | Next.js App Router | SEO, rendu serveur/statique, routes API, manifest PWA |
| Administration | Next.js App Router | Réutilisation du socle web et composants internes |
| UI mobile | React Native Paper ou composants internes + NativeWind optionnel | Accessibilité et vélocité ; éviter une dépendance excessive au style web |
| UI web/admin | Tailwind CSS + Radix UI/shadcn adaptés | Composants accessibles et composition rapide |
| État serveur | TanStack Query | Cache, synchronisation, mutations et invalidation |
| État local | Zustand limité | État UI global léger ; éviter de dupliquer les données serveur |
| Formulaires | React Hook Form + Zod | Validation partagée client/serveur |
| Backend MVP | Supabase | PostgreSQL, Auth, Storage, fonctions, Realtime sélectif |
| Base | PostgreSQL + PostGIS | Modèle relationnel robuste et requêtes géographiques |
| ORM/migrations | Drizzle ORM + migrations SQL Supabase | Types TS sans masquer SQL, migrations auditables |
| Recherche MVP | PostgreSQL FTS + `pg_trgm` | Coût et complexité faibles |
| Recherche phase 2 | Meilisearch | Facettes, vitesse et tolérance aux fautes configurables |
| Fichiers | Supabase Storage ou stockage S3 compatible | Buckets publics/privés, transformations médias |
| Jobs | Inngest/Trigger.dev ou file managée validée pour l’hébergement | Relances, expirations, indexation, rapports |
| E-mail | Fournisseur transactionnel conforme et accessible | Modèles, suivi de livraison, webhooks |
| Push mobile | Expo Notifications puis FCM/APNs direct si nécessaire | Livraison rapide pour le MVP |
| Cartographie | Adaptateur de fournisseur, sélection après test en Chine | Évite le verrouillage et les incompatibilités locales |
| Analytics produit | PostHog auto-hébergé/région validée ou solution consentie | Événements et entonnoirs sans exposer le contenu sensible |
| Erreurs | Sentry | Crash reporting et source maps web/mobile |
| CI/CD | GitHub Actions + Vercel + EAS + migrations contrôlées | Automatisation par environnement |
| Tests | Vitest, Testing Library, Playwright, Maestro/Detox | Unitaires, intégration, E2E web et mobile |
| Documentation API | OpenAPI généré ou maintenu avec schémas Zod | Contrat testable entre clients et backend |

Expo permet de livrer des correctifs JavaScript, styles et images entre les soumissions aux stores grâce à EAS Update, mais les changements natifs exigent une nouvelle build. Les canaux, versions d’exécution, déploiements progressifs et retours arrière doivent faire partie du processus de publication.[^18][^19][^20]

## 9. Organisation du dépôt

```
afrolink/
├── apps/
│   ├── mobile/
│   │   ├── app/
│   │   │   ├── _layout.tsx
│   │   │   ├── index.tsx
│   │   │   ├── (auth)/
│   │   │   ├── (tabs)/
│   │   │   ├── listings/[slug].tsx
│   │   │   ├── guides/[slug].tsx
│   │   │   ├── trips/[id].tsx
│   │   │   ├── requests/[id].tsx
│   │   │   └── partner/
│   │   ├── src/
│   │   │   ├── features/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── services/
│   │   │   └── providers/
│   │   └── app.config.ts
│   ├── web/
│   │   ├── app/
│   │   │   ├── [locale]/
│   │   │   │   ├── (marketing)/
│   │   │   │   ├── (catalog)/
│   │   │   │   ├── guides/
│   │   │   │   └── account/
│   │   │   ├── api/
│   │   │   ├── manifest.ts
│   │   │   ├── robots.ts
│   │   │   └── sitemap.ts
│   │   ├── components/
│   │   └── lib/
│   └── admin/
│       ├── app/
│       │   ├── dashboard/
│       │   ├── listings/
│       │   ├── verifications/
│       │   ├── requests/
│       │   ├── partners/
│       │   ├── moderation/
│       │   ├── campaigns/
│       │   ├── content/
│       │   └── settings/
│       └── components/
├── packages/
│   ├── api-client/
│   ├── auth/
│   ├── config/
│   ├── database/
│   ├── domain/
│   ├── i18n/
│   ├── observability/
│   ├── schemas/
│   ├── ui-mobile/
│   ├── ui-web/
│   └── utils/
├── supabase/
│   ├── migrations/
│   ├── functions/
│   ├── seed.sql
│   └── tests/
├── docs/
│   ├── adr/
│   ├── api/
│   ├── runbooks/
│   └── product/
├── .github/workflows/
├── turbo.json
├── pnpm-workspace.yaml
└── package.json
```

Les interfaces web et mobile ne doivent pas partager directement leurs composants visuels, car leurs primitives et comportements diffèrent. Elles partagent les types, règles métier, validations, client API, traductions et jetons de design.

## 10. Routes recommandées

### 10.1 Mobile

```
/
/(auth)/sign-in
/(auth)/verify
/(tabs)/explore
/(tabs)/search
/(tabs)/saved
/(tabs)/requests
/(tabs)/profile
/listings/[slug]
/categories/[slug]
/guides/[slug]
/trips/new
/trips/[id]
/trips/[id]/edit
/requests/new
/requests/[id]
/reviews/new
/report/[entityType]/[entityId]
/partner/onboarding
/partner/dashboard
/partner/listings/[id]
/partner/requests/[id]
/settings/notifications
/settings/privacy
```

### 10.2 Web public

```
/[locale]
/[locale]/guangzhou
/[locale]/foshan
/[locale]/categories/[slug]
/[locale]/places/[slug]
/[locale]/services/[slug]
/[locale]/guides/[slug]
/[locale]/search
/[locale]/request
/[locale]/trips/[shareToken]
/[locale]/partner/join
/[locale]/account/*
```

### 10.3 Administration

```
/dashboard
/listings
/listings/new
/listings/[id]
/verifications
/verifications/[id]
/requests
/requests/[id]
/partners
/partners/[id]
/moderation/reviews
/moderation/reports
/content/guides
/campaigns
/billing
/users
/audit
/settings/*
```

### 10.4 API

```
GET    /v1/catalog/listings
GET    /v1/catalog/listings/:slug
GET    /v1/catalog/categories
GET    /v1/search
GET    /v1/guides/:slug
POST   /v1/favorites
DELETE /v1/favorites/:listingId
POST   /v1/trips
PATCH  /v1/trips/:id
POST   /v1/requests
POST   /v1/requests/:id/verify-contact
POST   /v1/requests/:id/consent
POST   /v1/requests/:id/match
POST   /v1/assignments/:id/accept
PATCH  /v1/assignments/:id/status
POST   /v1/partners/claim
POST   /v1/verifications
POST   /v1/reviews
POST   /v1/reports
GET    /v1/partner/metrics
POST   /v1/webhooks/*
```

Chaque endpoint d’écriture doit accepter une clé d’idempotence lorsque la répétition pourrait créer un doublon ou débiter plusieurs fois des crédits.

## 11. Composants applicatifs

### 11.1 Composants transverses

- `AppShell`, `Screen`, `TopBar`, `BottomTabs`.
- `Button`, `IconButton`, `TextField`, `Select`, `DatePicker`.
- `Modal`, `BottomSheet`, `Dialog`, `Toast`.
- `Skeleton`, `EmptyState`, `ErrorState`, `OfflineBanner`.
- `LanguageSwitcher`, `ConsentNotice`, `ReportButton`.
- `ImageGallery`, `ImageUploader`, `DocumentViewer`.

### 11.2 Composants catalogue

- `SearchBar`, `SearchSuggestions`, `FilterSheet`, `SortMenu`.
- `ListingCard`, `ListingHeader`, `CategoryChip`.
- `TrustIndicators`, `SponsoredLabel`, `LastCheckedAt`.
- `OpeningHours`, `AddressBlock`, `ContactActions`.
- `MapPreview`, `DistanceBadge`, `NearbyCarousel`.

### 11.3 Composants demandes

- `RequestWizard`, `RequestTypeStep`, `BudgetStep`.
- `ContactVerificationStep`, `SharingConsentStep`.
- `RequestTimeline`, `AssignmentCard`, `LeadStatusControl`.
- `CreditBalance`, `RefundReasonDialog`.

### 11.4 Composants administration

- `DataTable`, `BulkActions`, `AuditDrawer`.
- `ModerationQueue`, `VerificationChecklist`.
- `TranslationMatrix`, `PublicationWorkflow`.
- `PartnerPipeline`, `CampaignPlacementEditor`.
- `RolePermissionMatrix`.

## 12. Modèle de données

### 12.1 Identité et organisation

| Table | Champs essentiels |
| --- | --- |
| `profiles` | `id`, `display_name`, `locale`, `country_code`, `preferred_channel`, timestamps |
| `user_consents` | `user_id`, `consent_type`, `policy_version`, `granted_at`, `revoked_at`, `evidence` |
| `organizations` | `id`, `legal_name`, `display_name`, `type`, `registration_no_encrypted`, `status` |
| `organization_members` | `organization_id`, `user_id`, `role`, `status` |
| `roles` / `permissions` | rôles internes et autorisations granulaires |

### 12.2 Catalogue

| Table | Champs essentiels |
| --- | --- |
| `categories` | arborescence, icône, ordre, état |
| `listings` | `organization_id`, catégorie, `slug`, statut, ville, district, géométrie, niveau de visibilité |
| `listing_translations` | `listing_id`, `locale`, nom, résumé, description, données SEO |
| `listing_aliases` | alias, translittération, langue |
| `listing_contacts` | type, valeur chiffrée si nécessaire, public/privé, vérifié |
| `listing_hours` | jour, ouverture, fermeture, exception |
| `listing_media` | fichier, type, ordre, droit d’utilisation, statut |
| `listing_attributes` | attributs validés par catégorie |
| `listing_relations` | proximité, succursale, marché parent, service associé |
| `listing_metrics_daily` | vues, contacts, favoris et demandes agrégés |

La localisation sera stockée en `geography(Point, 4326)` ou modèle équivalent, avec index spatial. Les adresses chinoises et traduites restent dans des champs distincts.

### 12.3 Confiance

| Table | Champs essentiels |
| --- | --- |
| `claims` | fiche, demandeur, organisation, statut, preuves |
| `verification_cases` | type, statut, risque, vérificateur, échéance |
| `verification_checks` | contrôle, méthode, résultat, commentaire interne |
| `verification_documents` | chemin privé, type, chiffrement, rétention |
| `trust_signals` | signal, source, période, valeur publiée |
| `reports` | entité, auteur, catégorie, preuve, priorité, statut |
| `moderation_actions` | décision, motif, durée, auteur |

### 12.4 Demandes et monétisation

| Table | Champs essentiels |
| --- | --- |
| `service_requests` | utilisateur, type, données métier JSON validées, budget, période, ville, statut |
| `request_consents` | finalité, destinataires max, texte versionné, horodatage |
| `request_assignments` | demande, partenaire, prix crédits, statut, échéance |
| `request_events` | journal immuable des transitions |
| `plans` | limites, fonctionnalités, prix catalogue |
| `subscriptions` | organisation, plan, période, statut, référence externe |
| `credit_wallets` | organisation, solde |
| `credit_ledger` | débit/crédit immuable, motif, demande, idempotence |
| `campaigns` | sponsor, période, budget, statut |
| `placements` | emplacement, ciblage, limites et impressions |

Le portefeuille doit être calculé depuis un registre immuable ou maintenu transactionnellement avec le registre comme source d’audit. Un débit et une affectation de demande doivent se produire dans la même transaction.

### 12.5 Contenu et engagement

| Table | Champs essentiels |
| --- | --- |
| `guides` | auteur, statut, publication, révision, expiration |
| `guide_translations` | langue, titre, contenu structuré, SEO |
| `favorites` | utilisateur, fiche, collection |
| `trips` | utilisateur, titre, dates, partage |
| `trip_items` | parcours, fiche, ordre, note |
| `reviews` | utilisateur, fiche, interaction, note, contenu, statut |
| `notifications` | destinataire, type, données, état |
| `device_tokens` | utilisateur, plateforme, jeton, dernière activité |

### 12.6 Audit

`audit_logs` doit enregistrer acteur, rôle, action, ressource, identifiant, date, adresse réseau tronquée si nécessaire, avant/après filtré et identifiant de requête. Les secrets, documents et coordonnées sensibles ne doivent jamais être copiés dans les journaux.

## 13. Politiques d’accès

Exemples de règles RLS :

- `profiles` : lecture et modification par le propriétaire ; accès support via fonctions contrôlées.
- `favorites` et `trips` : propriétaire uniquement, sauf lien de partage explicitement activé.
- `service_requests` : créateur et personnel autorisé ; partenaire uniquement via `request_assignments` acceptée.
- `organizations` : lecture publique limitée aux champs publiés ; modification par membres habilités, soumise à validation.
- `verification_documents` : vérificateurs autorisés seulement.
- `reviews` : lecture publique si publiées ; création par utilisateur éligible ; aucune modification par le partenaire.
- `credit_ledger` : lecture organisationnelle ; écriture uniquement serveur.
- `audit_logs` : lecture réservée aux rôles d’audit ; écriture applicative append-only.

Chaque migration ajoutant une table exposée doit ajouter ses privilèges, politiques et tests RLS. La documentation Supabase recommande explicitement un test permettant de vérifier les accès autorisés et refusés pour `anon` et `authenticated` sur chaque opération.[^1]

## 14. Sécurité et conformité

### 14.1 Contrôles techniques

- HTTPS partout.
- Authentification forte pour l’administration.
- Rotation des secrets et séparation par environnement.
- Validation Zod côté client et serveur.
- Requêtes paramétrées.
- Rate limiting par compte, adresse et action.
- Protection CSRF pour les flux web concernés.
- En-têtes CSP, HSTS, `nosniff`, politique de frame et permissions.
- Analyse antivirus des documents importés.
- Types MIME et taille vérifiés.
- URL signées courtes pour les documents privés.
- Dépendances surveillées et mises à jour planifiées.
- Sauvegardes et restauration testées.
- Revue d’accès trimestrielle.
- Test d’intrusion avant ouverture publique significative.

### 14.2 Données personnelles en Chine

La plateforme doit obtenir un avis juridique local avant le pilote. La PIPL peut s’appliquer aux traitements concernant des personnes situées en Chine et impose des obligations particulières pour la transmission de données à un destinataire hors de Chine. Les articles 38 et 39 prévoient notamment un mécanisme légal de transfert, l’information de la personne et un consentement séparé ; une analyse d’impact peut aussi être exigée selon le traitement.[^21][^22][^23]

Décisions d’architecture recommandées :

- Cartographier toutes les données et tous les sous-traitants avant développement final.
- Séparer données publiques, comptes, prospects et documents sensibles.
- Choisir la région d’hébergement après analyse juridique et test de connectivité en Chine.
- Ne transmettre aucune donnée personnelle hors de Chine par défaut sans base et mécanisme validés.
- Versionner les consentements, finalités et destinataires.
- Prévoir export, correction, suppression et retrait de consentement.
- Fixer des durées de conservation : demandes inactives, preuves de vérification, journaux et notifications.
- Pseudonymiser les analytics et exclure le contenu des demandes des outils tiers.

### 14.3 Publication en Chine

Si l’application est distribuée ou fournit des services internet en Chine continentale, le projet doit vérifier l’obligation d’enregistrement d’application/ICP, les informations à afficher et les exigences spécifiques des canaux de distribution. Des règles publiées depuis 2023 imposent un dépôt avant lancement pour les nouvelles applications concernées et l’affichage du numéro d’enregistrement ; les magasins Android chinois peuvent aussi demander des justificatifs supplémentaires.[^24][^25]

Cette étape est un jalon « go/no-go » distinct. Le choix du compte développeur, de l’entité juridique, de l’hébergement, du domaine et du store doit être validé avant la publication, non à la fin du développement.

## 15. Analytics et KPI

### 15.1 Entonnoir utilisateur

- Visite ou installation.
- Recherche effectuée.
- Fiche consultée.
- Favori ou parcours créé.
- Action de contact.
- Demande commencée.
- Demande validée et consentie.
- Partenaire affecté.
- Contact confirmé.
- Résultat déclaré.

### 15.2 KPI partenaire

- Vues utiles de fiche.
- Actions de contact.
- Demandes reçues et acceptées.
- Délai médian de première réponse.
- Devis envoyés.
- Taux gagné/perdu déclaré.
- Crédits consommés/remboursés.
- Coût par demande acceptée.
- Renouvellement et résiliation.

### 15.3 KPI qualité

- Pourcentage de fiches contrôlées et à jour.
- Taux d’erreurs signalées.
- Délai de traitement d’un signalement.
- Partenaires suspendus.
- Demandes invalides.
- Avis liés à une interaction traçable.
- Taux de succès des notifications.
- Crash-free users et erreurs par version.

Les événements analytiques doivent porter des identifiants pseudonymes et exclure les messages libres, pièces justificatives, numéros complets et données sensibles.

## 16. Tests et qualité

### 16.1 Stratégie

- Tests unitaires : règles métier, tarification, statuts, consentements et validateurs.
- Tests de composants : formulaires, filtres, états vides et accessibilité.
- Tests d’intégration : base, RLS, stockage, notifications et transactions de crédits.
- Tests contractuels : schémas API et compatibilité des clients.
- E2E web : recherche, connexion, demande, administration et publication.
- E2E mobile : navigation, hors ligne limité, permissions, deep links et push.
- Tests de charge : recherche, listes, distribution des demandes.
- Tests de sécurité : autorisations horizontales, téléchargement privé, rate limit et injection.
- Tests terrain : Android milieu de gamme, iPhone, réseaux chinois et réseaux internationaux.

### 16.2 Critères de sortie

Une version ne peut être publiée si :

- Un test critique échoue.
- Une politique RLS n’est pas couverte.
- Une migration n’a pas été testée en préproduction.
- Une vulnérabilité critique ou haute exploitable reste ouverte.
- Les parcours de consentement ou suppression ne fonctionnent pas.
- Les crashs empêchent un parcours principal.
- Les traductions essentielles manquent.
- Le retour arrière n’est pas défini.

## 17. CI/CD et environnements

### 17.1 Environnements

- `local` : Supabase local, données fictives.
- `development` : intégration continue et tests partagés.
- `staging` : copie fonctionnelle sans données personnelles de production.
- `production` : accès restreint et changements approuvés.

### 17.2 Pipeline pull request

1. Installation verrouillée.
2. Lint et formatage.
3. Vérification TypeScript.
4. Tests unitaires et composants.
5. Analyse des dépendances et secrets.
6. Build web/admin/mobile.
7. Tests migrations/RLS.
8. Preview web et rapport de contrôle.
9. Approbation obligatoire pour migrations sensibles.

### 17.3 Déploiement

- Web/admin : prévisualisation à chaque PR, production après merge approuvé.
- Base : migrations versionnées, sauvegarde préalable pour changement risqué.
- Mobile : canaux `development`, `preview`, `staging`, `production`.
- EAS Update : uniquement pour changements compatibles avec la version native, déploiement progressif puis généralisation.
- Feature flags : lancement progressif des leads, avis, sponsoring et paiements.

## 18. Découpage de réalisation

### Phase 0 — Cadrage, 2 à 3 semaines

Livrables :

- Ateliers métiers.
- Taxonomie et modèle de confiance.
- Cartographie des données.
- Parcours UX et prototype cliquable.
- Audit conformité/hébergement/distribution Chine.
- Architecture et décisions techniques formalisées.
- Backlog priorisé et plan de mesure.

Critère de passage : les responsabilités juridiques, le périmètre MVP, les langues et la stratégie de données sont approuvés.

### Phase 1 — Fondation, 3 à 4 semaines

- Monorepo et environnements.
- Design system web/mobile.
- Authentification et profils.
- Base, migrations, RLS et audit.
- Catalogue, catégories, médias et traductions.
- Squelette admin et observabilité.

### Phase 2 — MVP, 6 à 8 semaines

- Recherche, filtres, fiches, carte et proximité.
- Favoris et parcours simple.
- Formulaire de demande qualifiée.
- Affectation manuelle/semi-automatique.
- Onboarding partenaire et vérification.
- Guides web/SEO.
- Notifications essentielles.
- Analytics produit et partenaire.

### Phase 3 — Pilote, 4 à 6 semaines

- Import et contrôle du catalogue initial.
- Recrutement des partenaires pilotes.
- Tests terrain Guangzhou/Foshan.
- Ajustement des formulaires et règles de qualification.
- Mise en place des crédits et rapports.
- Durcissement sécurité et performance.
- Préparation stores et conformité.

### Phase 4 — Industrialisation

- Recherche dédiée si nécessaire.
- Automatisation des expirations et relances.
- Abonnements et facturation intégrés.
- Campagnes sponsorisées.
- Portugais et chinois partenaire.
- Extension géographique contrôlée.
- SLA, support et reporting avancés.

## 19. Priorités MoSCoW

### Must have

- Catalogue multilingue et back-office.
- Recherche, filtres et fiches.
- Authentification minimale.
- Demandes qualifiées et consentements.
- Partenaires, revendication et vérification.
- Administration, modération et audit.
- Analytics essentiels.
- Sécurité, RLS, sauvegarde et suppression de compte.

### Should have

- Favoris et Sourcing Trip.
- Carte et proximité.
- Notifications push.
- Portefeuille de crédits.
- Avis après interaction.
- Rapports partenaire.
- PWA installable.

### Could have

- Recherche Meilisearch.
- Traduction assistée avec validation humaine.
- QR codes partenaires.
- Campagnes événementielles avancées.
- Recommandations personnalisées.

### Won’t have au MVP

- Paiement utilisateur-prestataire.
- Messagerie temps réel complète.
- Réservation garantie.
- Place de marché de change.
- Livraison intégrée.
- IA autonome donnant des conseils juridiques ou financiers.

## 20. Équipe recommandée

Configuration minimale sérieuse :

- 1 Product Owner à temps plein.
- 1 UX/UI designer pendant le cadrage puis à temps partiel.
- 1 lead full-stack/architecte.
- 1 développeur mobile React Native.
- 1 développeur web/backend TypeScript.
- 1 QA automation à temps partiel puis renforcé avant pilote.
- 1 DevOps/sécurité à temps partiel.
- 1 responsable opérations contenu/vérification.
- 1 conseil juridique Chine et protection des données selon jalons.

Une équipe de deux développeurs peut produire un prototype, mais le lancement commercial exige au minimum une responsabilité explicite pour QA, opérations, contenu et conformité.

## 21. Estimation de charge

Les fourchettes suivantes sont des estimations internes proposées, à affiner après prototype et backlog :

| Bloc | Charge indicative |
| --- | --- |
| Cadrage, UX, architecture | 30 à 50 jours-personnes |
| Socle, auth, DB, sécurité | 35 à 55 jours-personnes |
| Catalogue, recherche, cartes | 45 à 70 jours-personnes |
| Demandes et partenaires | 50 à 80 jours-personnes |
| Admin, modération, contenu | 45 à 70 jours-personnes |
| Mobile, web/PWA et intégration | 60 à 95 jours-personnes |
| QA, DevOps, stores, pilote | 40 à 65 jours-personnes |
| **Total MVP pilote** | **305 à 485 jours-personnes** |

Avec une équipe pluridisciplinaire de quatre à six personnes, la cible réaliste est environ quatre à six mois jusqu’au pilote, sous réserve de décisions rapides, d’un périmètre strict et de l’absence de blocage réglementaire. L’intégration de paiements, un hébergement complexe en Chine, plusieurs stores Android chinois ou une messagerie complète augmenteraient fortement cette charge.

## 22. Critères d’acceptation MVP

Le MVP est accepté lorsque :

- Un visiteur trouve une fiche par catégorie, texte, ville et district.
- Une fiche affiche une adresse cohérente, sa dernière date de contrôle et son niveau de confiance.
- Un utilisateur crée un compte, enregistre un favori et supprime son compte.
- Une demande qualifiée ne peut être distribuée sans contact vérifié et consentement enregistré.
- L’équipe peut affecter la demande à un nombre limité de partenaires.
- Le partenaire accepte ou refuse et met à jour le statut.
- Toute consommation ou restitution de crédits est auditée et idempotente.
- L’administration publie, suspend et expire une fiche sans accès direct à la base.
- Un avis n’est publié qu’après une interaction éligible.
- Les rôles ne peuvent ni lire ni modifier les données hors de leur périmètre.
- Les sauvegardes, la restauration et le rollback de version sont testés.
- Les parcours critiques fonctionnent sur Android, iOS et web mobile.
- Les pages publiques principales sont indexables et multilingues.
- Les mentions, politiques et consentements validés sont déployés.

## 23. Risques et parades

| Risque | Impact | Parade |
| --- | --- | --- |
| Prestataires insuffisants | Catalogue sans valeur | Pilote par catégories et quartiers, partenaires engagés avant lancement |
| Données obsolètes | Perte de confiance | Expiration, relances, signalements et vérification périodique |
| Faible ROI partenaire | Résiliations | Leads qualifiés, reporting et phase pilote à la performance |
| Fraude/faux avis | Réputation | Interaction traçable, modération, règles d’éligibilité |
| Fuite de données | Juridique et réputation | RLS, chiffrement, moindre privilège, tests et audit |
| Transfert international non conforme | Blocage réglementaire | Cartographie, hébergement et mécanisme juridique validés avant production |
| Réseau ou services bloqués en Chine | App inutilisable | Tests locaux, fournisseurs interchangeables, cache et mode dégradé |
| Verrouillage fournisseur | Coût de migration | Adaptateurs, SQL portable, exports, stockage standard |
| Surdimensionnement technique | Retard et coût | Monolithe modulaire, recherche PostgreSQL avant service dédié |
| Saisonnalité Canton Fair | Revenus irréguliers | Offres permanentes et campagnes événementielles séparées |
| Refus de store | Retard lancement | Dossier ICP/store, notes de review et test de soumission anticipé |

## 24. Gouvernance du projet

- Sprint de deux semaines.
- Démonstration et validation à chaque sprint.
- Backlog unique priorisé par le Product Owner.
- Décisions d’architecture documentées sous forme d’ADR.
- Comité hebdomadaire produit/tech/opérations.
- Revue mensuelle sécurité, données et KPI.
- Aucun changement réglementaire, paiement ou collecte sensible sans revue dédiée.
- Définition of Done commune : code, tests, analytics, traduction, accessibilité, documentation et observabilité.

## 25. Livrables contractuels

- Code source du monorepo et historique Git.
- Applications mobile, web/PWA et administration.
- Schéma de base, migrations, seed et tests RLS.
- Spécification OpenAPI et collection de tests.
- Design system et fichiers sources UX/UI.
- Configuration CI/CD et environnements.
- Matrice rôles/permissions.
- Registre des événements analytics.
- Plan de sauvegarde et restauration.
- Runbooks incidents, publication et rollback.
- Documentation d’exploitation du back-office.
- Documentation de conformité et cartographie des données préparées avec le conseil compétent.
- Rapport de tests, sécurité et compatibilité.
- Formation de l’équipe opérations et administration.

## 26. Recommandation finale

Le socle recommandé est **React Native + Expo pour le mobile, Next.js pour le web/PWA et l’administration, Supabase/PostgreSQL/PostGIS pour le backend, TypeScript partagé dans un monorepo pnpm/Turborepo**. Cette combinaison maximise la vitesse de livraison et le partage de logique tout en conservant des interfaces adaptées à chaque plateforme.[^3][^26][^4]

La décision la plus importante n’est toutefois pas le framework. Le succès dépend d’un workflow de confiance vérifiable, d’un système de demandes consenties et traçables, d’un back-office opérationnel solide et d’une stratégie de conformité Chine validée avant publication. Le MVP doit donc investir autant dans les outils internes, les politiques d’accès et la qualité des données que dans l’expérience publique.

---

# Addendum — Recommandation finale de stack

Pour **AfroLink**, la recommandation finale retenue dans notre échange est la suivante : une application iOS/Android et une application Web/PWA, qui partagent le même backend et une partie du code métier, mais pas nécessairement toute leur interface.

## 1. Applications et interfaces

| Partie de la plateforme | Stack retenue | Rôle |
|---|---|---|
| Application iOS et Android | **React Native + Expo**, Expo Router, TypeScript | Application mobile destinée aux voyageurs, entrepreneurs et agents |
| Site public et PWA | **Next.js**, React, TypeScript | Recherche, consultation des fiches, référencement et accès sans installation |
| Portail des prestataires et administration | Next.js, dans la même application web au départ | Gestion des annonces, demandes, vérifications et modération |
| Données et formulaires côté interface | TanStack Query, React Hook Form, Zod | Requêtes, cache, formulaires et validation |

Le choix que nous avons retenu n’est donc pas « Expo pour toutes les interfaces ». C’est Expo pour le mobile et Next.js pour le Web/PWA, avec une mutualisation ciblée.

## 2. Backend et données

| Couche | Choix retenu |
|---|---|
| API et logique métier | NestJS, sous forme de monolithe modulaire |
| Contrats d’API | REST et OpenAPI |
| Base de données | PostgreSQL avec PostGIS |
| Cache et tâches asynchrones | Redis et BullMQ, à introduire selon les besoins |
| Images et documents | Stockage compatible S3 |
| Recherche au lancement | PostgreSQL Full Text Search et `pg_trgm` |
| Recherche avancée ultérieure | Meilisearch, uniquement si nécessaire |

Par rapport à la première proposition, Supabase n’est plus le socle obligatoire : il reste une option de service géré, mais la recommandation finale place une API métier NestJS entre les applications et les données.

## 3. Organisation du code

Nous avons retenu un monorepo TypeScript avec pnpm et Turborepo, organisé autour de :

- `apps/mobile` : application Expo ;
- `apps/web` : site public, PWA et portails ;
- `apps/api` : backend NestJS ;
- `packages` : types, contrats API, validations, traductions, règles métier et design tokens partagés.

Le principe est de partager les règles et les données autant que possible, tout en adaptant les écrans aux usages mobiles ou desktop.

## 4. Adaptations prévues pour la Chine

La recommandation inclut également :

- AMap/Gaode pour la cartographie en Chine, derrière une interface permettant de changer de fournisseur ;
- une passerelle de notifications distinguant APNs, FCM et un fournisseur chinois ;
- un hébergement régional et des flux de données à valider avant lancement ;
- des tests sur de vrais appareils chinois, notamment sans services Google.

Ces fournisseurs et modalités de déploiement restent des points à valider par prototype et revue réglementaire, pas des décisions d’achat déjà arrêtées.

En résumé : React Native/Expo pour iOS et Android, Next.js pour le Web et la PWA, NestJS pour le backend, et PostgreSQL/PostGIS pour les données. C’est la recommandation finale de notre échange, et non Flutter, une PWA seule ou une interface Expo unique pour toutes les plateformes.
