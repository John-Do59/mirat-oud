# Mir'at Oud — Vision Produit, Stratégie B2B Maisons Orientales & Feuille de Route Data

> Document de référence stratégique — positionnement **100 % Brand-Safe**, pitch partenaires/jury, offres B2B pour maisons et distributeurs de parfumerie orientale, capacités créatives (Mixologie & Concept Lab) et cartographie des données à acquérir en V2/V3.

---

## 1. Pitch humain & Positionnement (20 secondes)

> **« Mir'at Oud est le premier conseiller olfactif intelligent dédié à la parfumerie orientale. En analysant plus de 140 000 fragrances et 71 maisons du Golfe, la plateforme aide chacun à découvrir des créations proches de ses goûts, à anticiper leur vraie tenue et leur saison idéale, et à composer des accords de layering sur-mesure — pour choisir un parfum en toute confiance, sans jamais acheter à l'aveugle. »**

### Règle de positionnement face aux marques (Brand-Safe)
Vis-à-vis des maisons orientales, distributeurs et boutiques, Mir'at Oud se présente exclusivement comme une **plateforme d'intelligence olfactive, d'aide à la découverte par affinité de pyramide, de conseil de port et de layering oriental** — jamais comme un outil de comparaison de copies.

---

## 2. Les 3 problématiques terrain auxquelles Mir'at Oud répond

| # | Problématique vécue par le client | Réponse apportée par Mir'at Oud (en production sur `miratoud.com`) |
|---|---|---|
| **1** | **L'achat à l'aveugle (*blind buy*)** : plus de 7 800 références chez les maisons du Golfe (Lattafa, Afnan, Armaf, Al Haramain, Paris Corner, French Avenue, Rasasi, Swiss Arabian…), majoritairement absentes des parfumeries physiques en France, avec des avis réseaux sociaux souvent contradictoires ou sponsorisés. | **Moteur d'Affinité Orientale (Two-Stage LambdaRank)** : identifie en `< 5 ms` les créations orientales les plus proches en ADN olfactif (pyramide, accords, concentration, famille), avec filtres par concentration (`Extrait`, `EDP Intense`, `Élixir`, `Attar`). |
| **2** | **L'opacité sur la tenue, le sillage et le moment de port** : deux parfums décrits comme « intenses » peuvent offrir 3 h ou 10 h de tenue, ou devenir étouffants en été. | **Guide de Port & Performance IA (CatBoost + PubChem NIH + TreeSHAP)** : estime tenue, sillage, saison idéale et profil Jour/Nuit à partir des notes et de leurs propriétés physico-chimiques réelles (masse molaire, XLogP, volatilité), et **explique en français/anglais quels ingrédients portent le sillage**. |
| **3** | **La peur de rater le layering oriental** : superposer une huile concentrée (attar) et une eau de parfum est un pilier de la culture du Golfe, mais sans repère technique, le mélange peut saturer ou créer un conflit d'accords. | **Simulateur de Layering Oriental (NPMI + contrefactuel CatBoost)** : calcule le score d'harmonie, révèle les **notes ponts**, détecte les conflits d'accords, indique l'ordre d'application physique (huile puis voile EDP) et simule le gain de tenue/sillage. |

---

## 3. Comment faire évoluer Mir'at Oud pour travailler AVEC les marques et boutiques orientales (B2B)

Cinq leviers concrets pour transformer Mir'at Oud en partenaire commercial des maisons et distributeurs :

1. **Widget « Sommelier Olfactif IA » en marque blanche (e-commerce & tablettes en boutique)**
   - Le visiteur saisit un parfum qu'il aime ou 3 notes préférées → le widget recommande **uniquement des références en stock dans le catalogue de la boutique partenaire**, avec tenue estimée et guide de port.
   - **Impact business :** lève le frein de l'achat sans sentir à travers l'écran, augmente le taux de conversion et réduit les retours.
2. **Générateur de « Duos & Coffrets Layering » (Upsell du panier moyen)**
   - Sur chaque fiche produit, le moteur de layering propose un 2e flacon ou un attar complémentaire en stock (*« Harmonie 89 % — Accord Royal »*).
   - **Impact business :** permet aux boutiques et marques de vendre des **coffrets duo prêts à offrir** (Ramadan, Aïd, Noël, Saint-Valentin) et de doubler la valeur panier.
3. **Pages Maisons « Partenaires Officielles » & redirection marchande**
   - S'appuie sur les pages SEO bilingues existantes (`/maisons/[slug]` et `/en/maisons/[slug]`) pour intégrer les visuels packshots officiels sous licence, les lancements 2026 en avant-première et un bouton *« Où acheter »* (affiliation ou abonnement B2B).
4. **Quiz Olfactif guidé en 30 secondes (acquisition débutants)**
   - 4 questions simples (ambiance, saison, intensité, budget) pour les clients qui n'ont pas encore de parfum de référence en tête.
5. **Baromètre « Market Intelligence & Tendances Olfactives » (Data B2B)**
   - Tableaux de bord trimestriels issus de recherches **strictement anonymisées et agrégées (RGPD)** sur `miratoud.com` : notes montantes par pays (`FR` / `EN`), familles recherchées par saison, combinaisons layering les plus testées et manques de gamme identifiés.

---

## 4. Création de nouveaux parfums & Mixologie : ce que l'application peut (et ne doit pas prétendre) faire

### Niveau A — Mixer des parfums existants pour créer une signature unique (**Faisable immédiatement / V2**)
Mir'at Oud le réalise déjà à 2 références via le Simulateur de Layering, et peut évoluer vers un **Atelier de Mixologie Olfactive** :
- **Combos cachés de la Garde-Robe :** l'utilisateur ajoute les parfums qu'il possède déjà → l'IA calcule automatiquement les meilleures superpositions cachées dans sa propre collection (ex. meilleur duo Hiver / Bureau / Soirée).
- **Recettes de mixologie 2 à 3 flacons avec ratios de vaporisations :** ex. *1 touche d'Attar Oud + 2 vaporisations Vanille ambrée + 1 vaporisation Agrume frais*, avec estimation du profil final.

### Niveau B — Aider une marque à concevoir un nouveau parfum de zéro (**Concept Lab R&D — V3**)
- **Ce que l'IA peut apporter concrètement :**
  1. **Détection de « trous de marché » (*white spaces*)** parmi les 140 237 références : identifier des associations de notes harmonieuses (NPMI élevé) et encore peu exploitées commercialement.
  2. **Pré-validation d'une pyramide Tête / Cœur / Fond** : équilibrage par volatilité physique (PubChem) + simulation prédictive de la tenue, du sillage et de la saisonnalité cible (CatBoost + TreeSHAP) avant le premier essai laboratoire.
  3. **Génération d'un Brief Créatif structuré** prêt à être transmis à un parfumeur ou une maison de composition (Givaudan, Symrise, Mane, Robertet, parfumeurs du Golfe).
- **Limite scientifique à assumer explicitement (gage de crédibilité face aux professionnels) :**
  - Une IA fondée sur des notes publiques **ne remplace pas un parfumeur (« Nez ») ni un laboratoire de formulation** : elle ne calcule pas la formule pondérale au milligramme, la macération réelle, la stabilité physico-chimique dans le temps ni la validation toxicologique finale **IFRA**.
  - Elle agit en amont comme **accélérateur d'idéation et de pré-validation data-driven**, réduisant les cycles d'allers-retours marketing ↔ laboratoire.

---

## 5. Audit des données : ce que nous avons déjà vs ce qu'il nous manque

### 5.1 Ce que nous pouvons lancer DÈS AUJOURD'HUI sans aucune donnée supplémentaire
Avec le socle Gold v3 actuel (`140 237` parfums, `7 743` orientaux sur `71` maisons, **`85` concepts canoniques couvrant `99,10 %` des mentions**, **`85` molécules PubChem NIH (`InChIKey`) + `75/85` enrichies Pyrfume GoodScents (`CAS` + descripteurs parfumeurs)**, taux BCE Frankfurter, matrice NPMI `ROC-AUC = 0,6971`) :
- **Quiz Olfactif guidé (4 questions)** : faisable à 100 % immédiatement.
- **Mode « Combos cachés de ma Garde-Robe »** : faisable à 100 % immédiatement (tables Supabase + moteur `layering_v1` déjà en prod).
- **Atelier Mixologie 2 à 3 flacons** : faisable immédiatement en étendant le moteur NPMI 85 concepts + CatBoost existant.
- **Détection basique de « trous de marché »** (famille × saison × `85` concepts) : faisable immédiatement sur DuckDB Gold.

> **Règle d'architecture OLTP vs OLAP pour les futures données :** toute collecte utilisateur (*micro-feedback `👍/👎` en 1 clic* + *carnet de test optionnel avancé* sur les superpositions réelles) vit exclusivement dans **Supabase PostgreSQL (OLTP, RLS + RGPD)**, tandis que les référentiels scientifiques publics (**PubChem / Pyrfume / IFRA / CosIng**) vivent dans **DuckDB Gold (OLAP `:ro`, 0 % PII)**.

### 5.2 Les 7 types de données manquantes pour les paliers B2B et Concept Lab R&D

| Priorité | Type de donnée manquante | Pourquoi c'est nécessaire | Palier débloqué | Source légale & propre recommandée |
|---|---|---|---|---|
| **P0 (B2B)** | **Flux catalogue retail (EAN/SKU, prix EUR, volume ml, stock temps réel, URL marchand)** | Aujourd'hui seulement `0,49 %` de prix certifiés (`683` fiches via eBay US 2024 + Hugging Face `10ml` oct. 2026). Indispensable pour recommander des produits achetables en stock. | Widget Sommelier B2B, Affiliation, Coffrets Duo | Flux produit officiel fourni par la boutique partenaire (CSV/XML/API Shopify/WooCommerce) ou flux affiliés autorisés (Awin / CJ). |
| **P0 (Produit & Data)** | **Signaux de feedback utilisateur propriétaire en 2 niveaux (`👍/👎` 1 clic + carnet test optionnel)** | Aujourd'hui 100 % *cold-start* (zéro signal comportemental propre). Un formulaire 1 clic garantit un fort taux de réponse tout en offrant un mode avancé aux passionnés et tests échantillons. | Réentraînement supervisé Layering V2 & Ranking V5, personnalisation | Tables **Supabase RLS** dédiées (OLTP, consentement explicite RGPD, anonymisation analytique). |
| **P1 (B2B)** | **Packshots HD officiels sous licence & fiches nouveautés 2025–2026 (attars, huiles, bakhoor)** | Aujourd'hui zéro image packshot tierce (respect strict du droit d'auteur) et sous-représentation des huiles/bakhoor du Golfe. | Pages Maisons Partenaires, crédibilité e-commerce | Kit presse / contrat partenaire avec les maisons ou distributeurs officiels. |
| **P1 (B2B Data)** | **Analytique agrégée & anonymisée des recherches (par note, famille, saison, langue FR/EN)** | Aujourd'hui non collectée sous forme de métriques marché exploitables. | Rapports *Market Intelligence* vendables aux marques | Événements agrégés côté backend sans identifiant personnel (100 % conforme RGPD / CNIL). |
| **P2 (R&D Concept Lab)** | **Référentiel réglementaire IFRA (51e amendement) & allergènes cosmétiques UE (CosIng)** | Indispensable pour signaler dans un brief créatif les plafonds cutanés et les allergènes à déclaration obligatoire (Règlement CE 1223/2009 — CosIng restant informatif). | Concept Lab crédible face à des marques européennes | Standards publics IFRA + base publique **EU CosIng** + Open Beauty Facts (ODbL) dans DuckDB Gold. |
| **P2 (R&D Concept Lab)** | **Extension V3 de `85` → `250–500` matières premières aromatiques** *(pression de vapeur, point d'ébullition, seuil olfactif, substantivité)* | Nos **`85` concepts v3 (`99,10 %` couverture)** sont déjà optimaux pour les `140 237` fiches publiques ; l'extension à `250–500` molécules de synthèse (*Iso E Super, Cashmeran, Hedione, Éthyl-maltol…*) cible spécifiquement le Concept Lab R&D. | Briefs créatifs haute précision pour parfumeurs | **PubChem PUG-REST**, **Pyrfume Data Archive** (déjà branché !), **NIST Chemistry WebBook**. |
| **Hors périmètre public** | **Formules pondérales exactes (% par molécule, analyses GC-MS, essais macération/peau)** | Données strictement propriétaires des maisons de composition ; expliquent le plafond théorique de prédiction (*Noise Ceiling*). | Formulation laboratoire finale | Reste du ressort du parfumeur (« Nez ») partenaire — jamais inventé par l'IA. |

---

## 6. Priorisation pragmatique recommandée

1. **Immédiat (0 nouvelle donnée externe requise) :**
   - Ajouter la **boucle de feedback `👍/👎`** sur les recommandations et combos layering (pour commencer à accumuler l'actif data propriétaire dès les premiers visiteurs sur `miratoud.com`).
   - Lancer le mode **« Combos cachés de ma Garde-Robe »** et le **Quiz Olfactif 4 questions** (fort potentiel viral Instagram/TikTok + conversion).
2. **Court terme (premiers partenariats distributeurs / boutiques) :**
   - Connecter le **1er flux catalogue partenaire** (500 à 2 000 best-sellers orientaux avec prix, stock et liens d'achat) et proposer le **Widget Sommelier IA** en pilote gratuit 30 jours à 3 boutiques pilotes.
3. **Moyen terme (V3 — Concept Lab & Market Intelligence) :**
   - Enrichir le référentiel de `55` → `250+` molécules (PubChem + Pyrfume) et intégrer les alertes réglementaires **IFRA / CosIng** pour lancer le module **Studio de Brief Créatif IA**.
