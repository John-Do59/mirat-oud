# Modélisation des Données (MCD & MLD) — Supabase (OLTP) & DuckDB (OLAP)
## Mir'at Oud (مِرْآة العُود) — *Oriental Fragrance & Dupe Intelligence*

Ce document présente l'architecture de persistance **hybride OLTP / OLAP** de **Mir'at Oud**, incluant le **Modèle Conceptuel de Données (MCD)** global, le **Modèle Logique de Données (MLD)** transactionnel **Supabase PostgreSQL**, le **MLD analytique DuckDB Gold**, ainsi que les politiques **RLS / RGPD** et la stratégie de migrations.

---

## 1. Architecture de Persistance Hybride : Pourquoi Supabase + DuckDB ?

| Critère | **Supabase PostgreSQL (`eu-west-3`, Paris)** | **DuckDB Gold (`mirat_oud.duckdb`, `:ro`)** |
| :--- | :--- | :--- |
| **Rôle** | **OLTP** — Identité, Auth, préférences & garde-robe utilisateur | **OLAP** — Catalogue analytique, corpus ML, statistiques & vues |
| **Données hébergées** | Données personnelles (`auth.users`, `profiles`, `saved_perfumes`, `saved_dupes`, `saved_predictions`, `recommendation_feedback`) + agrégats communautaires anonymes (`recommendation_feedback_aggregates`) | Données publiques & analytiques (`140 237` parfums, `2 584` notes, **`85` molécules PubChem+Pyrfume**, `160` maisons Scento, `180` paires curatées) — **0 PII** |
| **Volume & Latence** | Faible volume, écritures concurrentes ACID, RLS par ligne (**`6` tables • `21` policies**) | **`140,26 Mo`** embarqué en lecture seule, requêtes colonnes `< 15 ms` |
| **Sécurité & RGPD** | **Row Level Security** (`auth.uid() = user_id`), JWT ES256/JWKS, triggers `private.*`, `delete_my_account()` (`ON DELETE CASCADE`) | Monté en lecture seule (`:ro`), **0 donnée personnelle**, **0 image tierce** (contrôlé par `data_contracts.py`) |
| **Stratégie de migrations** | **SQL DDL incrémentales versionnées** (`001` → `002` → `003` → `004` → **`005`**) | ***Atomic Rebuild-and-Swap*** depuis les Parquets Gold après validation des **24 Data Contracts** |

---

## 2. Modèle Conceptuel de Données (MCD — Formalisme Merise v1.3)

Le MCD ci-dessous modélise l'ensemble des entités métier du domaine parfumerie (**6 entités OLTP** incluant le Data Flywheel communautaire `005` + **6 entités OLAP**) et leurs associations cardinalisées, en matérialisant la **frontière étanche (`0 % PII`)** entre le domaine Utilisateur (**OLTP Supabase**) et le domaine Catalogue, Chimie & Intelligence Olfactive (**OLAP DuckDB** + **Redis ZSET anonyme**).

![Modèle Conceptuel de Données Merise v1.3 — Mir'at Oud](./assets/mcd_merise_mirat_oud.svg)

```mermaid
erDiagram
    UTILISATEUR ||--|| PROFIL : "possède (1,1 - 1,1)"
    UTILISATEUR ||--o{ PREDICTION_SAUVEGARDEE : "simule (0,N - 1,1)"
    UTILISATEUR ||--o{ AVIS_RECOMMANDATION : "évalue (0,N - 1,1)"
    AVIS_RECOMMANDATION }o--|| AGREGAT_AVIS : "alimente atomiquement (trigger)"
    PROFIL ||--o{ PARFUM_SAUVEGARDE : "enregistre (0,N - 1,1)"
    PROFIL ||--o{ DUPE_SAUVEGARDE : "compare (0,N - 1,1)"

    PARFUM_SAUVEGARDE }o..|| PARFUM : "référence via perfume_id"
    DUPE_SAUVEGARDE }o..|| PARFUM : "référence original & dupe"
    AVIS_RECOMMANDATION }o..|| PARFUM : "référence ref & cible"

    PARFUM }o--o{ NOTE_CANONIQUE : "se compose de (0,N - 0,N)"
    NOTE_CANONIQUE }o--o| MOLECULE_AROMATIQUE : "caractérise (0,1 - 1,N)"
    PARFUM }o--o| MAISON_METADATA : "appartient à (0,1 - 1,N)"
    PARFUM ||--o{ PAIRE_DUPE_CURATEE : "est original / dupe expert"
    PARFUM ||--o{ PAIRE_DUPE_COMMUNAUTAIRE : "est original / dupe voté"

    UTILISATEUR {
        uuid id PK "Identifiant Supabase Auth"
        string email UK "Adresse e-mail chiffrée"
        datetime created_at "Date d'inscription"
    }

    PROFIL {
        uuid id PK "Identifiant 1:1 Utilisateur"
        string username UK "Pseudonyme (2..32 car.)"
        string display_name "Nom affiché"
        string favorite_family "Famille olfactive favorite"
        datetime consent_accepted_at "Preuve consentement RGPD Art. 7"
        string consent_version "Version politique (ex. 2026-12)"
    }

    PARFUM_SAUVEGARDE {
        bigint id PK
        string perfume_id "Réf. logique DuckDB"
        string collection_status "favorite | owned | wishlist | tested"
        smallint personal_rating "Note personnelle (1..5)"
        string personal_notes "Commentaire privé"
    }

    DUPE_SAUVEGARDE {
        bigint id PK
        string reference_perfume_id "Réf. original DuckDB"
        string dupe_perfume_id "Réf. dupe oriental DuckDB"
        decimal similarity_score "Score de ressemblance (0..1)"
        decimal estimated_savings_eur "Économie estimée EUR"
        decimal price_ratio "Ratio prix Original / Dupe"
    }

    PREDICTION_SAUVEGARDEE {
        bigint id PK
        string formula_hash UK "Clé unique Studio ou layering:*"
        string formula_label "Nom formule ou duo Layering"
        decimal longevity_score "Tenue prédite (1..5)"
        decimal sillage_score "Sillage prédit (1..4)"
        string dominant_season "Saison dominante"
    }

    AVIS_RECOMMANDATION {
        bigint id PK "Migration 005 (Data Flywheel)"
        string feedback_type "dupe | layering"
        string reference_perfume_id "Réf. parfum source (≤ 64 car.)"
        string target_perfume_id "Réf. alternative ou partenaire"
        smallint vote "+1 fidèle/synergie | -1 différent"
        string reason_tag "Nuance optionnelle (CHECK croisé)"
    }

    AGREGAT_AVIS {
        string feedback_type PK "dupe | layering (0 % PII)"
        string reference_perfume_id PK
        string target_perfume_id PK
        integer up_votes "Compteur atomique ≥ 0"
        integer down_votes "Compteur atomique ≥ 0"
    }

    PARFUM {
        string perfume_id PK "Identifiant canonique (140 237)"
        string name "Nom du parfum"
        string brand "Maison / Marque"
        string olfactory_family "5 familles canoniques"
        string concentration_type "extrait | edp | edt | oil_attar..."
        boolean is_oriental_house "Maison orientale (71 maisons, 7 887 refs)"
        float longevity_score "Tenue communautaire (1..5)"
        float sillage_score "Sillage communautaire (1..4)"
        float price_per_100ml_eur "Prix vérifié EUR / 100ml (683 vérifiés)"
    }

    NOTE_CANONIQUE {
        string note_name PK "Nom brut de la note (2 584)"
        string canonical_id FK "Concept canonique (85 • 99,10 % couv.)"
        string label_fr "Traduction française UI"
        float volatility_score "Volatilité physique (0..1)"
        string material_origin "Origine Scento (1 009 enrichies)"
        string orb_color_hex "Couleur orbe Liquid Glass"
        string asset_path "Visuel détouré .webp"
    }

    MOLECULE_AROMATIQUE {
        string canonical_id PK "85 molécules (PubChem + Pyrfume)"
        bigint pubchem_cid "CID NIH vérifié"
        string inchikey "InChIKey standardisé (85/85)"
        string cas_number "Numéro CAS Pyrfume (75/85)"
        float molecular_weight "Masse molaire g/mol (r=-0,4019)"
        float xlogp "Lipophilie XLogP"
        float tpsa "Surface polaire TPSA"
        string pyrfume_descriptors "Descripteurs sensoriels parfumeurs"
    }

    MAISON_METADATA {
        string brand_normalized PK "160 maisons Scento CC BY 4.0"
        string country "Pays d'origine"
        integer founded_year "Année de fondation"
        string house_type "arabian | niche | designer"
        string description "Portrait éditorial de la maison"
    }

    PAIRE_DUPE_CURATEE {
        string pair_id PK "Identifiant paire experte (180)"
        string match_grade "exact_clone | close_twist | inspired_by"
        int relevance_score "Pertinence graduée (1..3)"
        string verified_source "Source de curation (Zero-Touch)"
    }

    PAIRE_DUPE_COMMUNAUTAIRE {
        string reference_perfume_id FK "9 562 paires communautaires"
        string dupe_perfume_id FK
        bigint up_votes "Votes positifs"
        bigint down_votes "Votes négatifs"
        float approval_ratio "Taux d'approbation"
    }
```

### Règles de gestion métier du MCD
1. **Unicité utilisateur–profil (`1,1 — 1,1`)** : tout compte créé dans `auth.users` déclenche automatiquement le trigger `private.handle_new_user()` qui insère la ligne correspondante dans `public.profiles` avec la preuve horodatée du consentement RGPD.
2. **Dénormalisation contrôlée sur la frontière OLTP/OLAP** : `saved_perfumes` et `saved_dupes` stockent `perfume_id` (référence logique vers DuckDB) ainsi qu'un instantané léger (`perfume_name`, `brand_name`, `olfactory_family`) afin que la Garde-Robe reste affichable instantanément même si le service analytique est indisponible.
3. **Effacement en cascade RGPD (`ON DELETE CASCADE`)** : supprimer un compte dans `auth.users` (via `public.delete_my_account()`) supprime atomiquement le profil, tous les parfums sauvegardés et tous les dupes sauvegardés.
4. **Zéro prix inventé** : les attributs prix (`price_per_100ml_eur`, `estimated_savings_eur`, `price_ratio`) sont strictement `NULL` lorsque la correspondance e-commerce ne passe pas les garde-fous de confiance (`high` / `medium`).

---

## 3. Modèle Logique de Données (MLD) — Supabase PostgreSQL (OLTP v1.3)

Implémenté dans `supabase/migrations/001_init_schema.sql`, `002_enrichment_prices.sql`, `003_rgpd_compliance.sql`, `004_saved_predictions.sql` et **`005_recommendation_feedback.sql`** (déployé et audité live sur le projet `mirat-oud` / `eu-west-3` — PostgreSQL 17, 0 alerte sécurité/perf sur les tables).

```mermaid
erDiagram
    AUTH_USERS ||--|| PUBLIC_PROFILES : "id -> id (ON DELETE CASCADE)"
    PUBLIC_PROFILES ||--o{ PUBLIC_SAVED_PERFUMES : "id -> user_id (ON DELETE CASCADE)"
    PUBLIC_PROFILES ||--o{ PUBLIC_SAVED_DUPES : "id -> user_id (ON DELETE CASCADE)"
    AUTH_USERS ||--o{ PUBLIC_SAVED_PREDICTIONS : "id -> user_id (ON DELETE CASCADE)"
    AUTH_USERS ||--o{ PUBLIC_RECOMMENDATION_FEEDBACK : "id -> user_id (ON DELETE CASCADE)"
    PUBLIC_RECOMMENDATION_FEEDBACK }o--|| PUBLIC_RECOMMENDATION_FEEDBACK_AGGREGATES : "trigger private.sync_* (0 % PII)"

    AUTH_USERS {
        uuid id PK
        text email
        jsonb raw_user_meta_data
        timestamptz created_at
    }

    PUBLIC_PROFILES {
        uuid id PK,FK "ref auth.users(id)"
        text username UK "CHECK length 2..32"
        text display_name
        text favorite_family "CHECK 5 familles"
        text_array preferred_notes "NOT NULL DEFAULT {}"
        jsonb olfactory_preferences "NOT NULL DEFAULT {}"
        text avatar_url
        timestamptz consent_accepted_at "RGPD Art. 7 (mig 003)"
        text consent_version "RGPD Art. 7 (mig 003)"
        timestamptz created_at "NOT NULL DEFAULT now()"
        timestamptz updated_at "Trigger set_updated_at()"
    }

    PUBLIC_SAVED_PERFUMES {
        bigint id PK "GENERATED ALWAYS AS IDENTITY"
        uuid user_id FK "NOT NULL ref public.profiles(id)"
        text perfume_id "NOT NULL"
        text perfume_name "NOT NULL"
        text brand_name "NOT NULL"
        text olfactory_family "CHECK 5 familles"
        text collection_status "CHECK favorite|owned|wishlist|tested"
        smallint personal_rating "CHECK 1..5"
        text personal_notes
        timestamptz created_at "NOT NULL DEFAULT now()"
        timestamptz updated_at "Trigger set_updated_at()"
    }

    PUBLIC_SAVED_DUPES {
        bigint id PK "GENERATED ALWAYS AS IDENTITY"
        uuid user_id FK "NOT NULL ref public.profiles(id)"
        text reference_perfume_id "NOT NULL"
        text reference_perfume_name "NOT NULL"
        text reference_brand "NOT NULL"
        text dupe_perfume_id "NOT NULL"
        text dupe_perfume_name "NOT NULL"
        text dupe_brand "NOT NULL"
        numeric_5_4 similarity_score "CHECK 0..1"
        text_array shared_notes "NOT NULL DEFAULT {}"
        numeric_8_2 estimated_savings_eur "Nullable (mig 002)"
        numeric_6_2 price_ratio "CHECK > 0 (mig 002)"
        text personal_notes
        timestamptz created_at "NOT NULL DEFAULT now()"
        timestamptz updated_at "Trigger set_updated_at()"
    }

    PUBLIC_SAVED_PREDICTIONS {
        bigint id PK "GENERATED ALWAYS AS IDENTITY (mig 004)"
        uuid user_id FK "NOT NULL ref auth.users(id)"
        text formula_hash "UNIQUE avec user_id (préfixe layering: pour Layering)"
        text formula_label "Libellé formule ou duo Layering"
        text olfactory_family "CHECK 5 familles"
        text concentration_type "CHECK 10 concentrations"
        numeric_4_2 longevity_score "CHECK 1..5"
        numeric_4_2 sillage_score "CHECK 1..4"
        text dominant_season
        text dominant_daypart
        timestamptz created_at "NOT NULL DEFAULT now()"
    }

    PUBLIC_RECOMMENDATION_FEEDBACK {
        bigint id PK "GENERATED ALWAYS AS IDENTITY (mig 005)"
        uuid user_id FK "NOT NULL ref auth.users(id) CASCADE"
        text feedback_type "CHECK dupe | layering"
        text reference_perfume_id "CHECK 1..64 & <> target"
        text target_perfume_id "CHECK 1..64"
        smallint vote "CHECK -1 | 1"
        text reason_tag "CHECK croisé avec feedback_type"
        timestamptz created_at "NOT NULL DEFAULT now()"
        timestamptz updated_at "Trigger set_updated_at()"
    }

    PUBLIC_RECOMMENDATION_FEEDBACK_AGGREGATES {
        text feedback_type PK "CHECK dupe | layering (mig 005)"
        text reference_perfume_id PK
        text target_perfume_id PK
        integer up_votes "CHECK >= 0 (trigger private)"
        integer down_votes "CHECK >= 0 (trigger private)"
        timestamptz updated_at "NOT NULL DEFAULT now()"
    }
```

### Contraintes, Index, Triggers & Sécurité RLS (Supabase)
- **Clés uniques métier** :
  - `saved_perfumes_user_perfume_unique` : `UNIQUE (user_id, perfume_id)`
  - `saved_dupes_user_pair_unique` : `UNIQUE (user_id, reference_perfume_id, dupe_perfume_id)`
  - `saved_predictions_user_formula_unique` : `UNIQUE (user_id, formula_hash)`
  - `recommendation_feedback_unique_vote` : `UNIQUE (user_id, feedback_type, reference_perfume_id, target_perfume_id)` + `CHECK (reference_perfume_id <> target_perfume_id)` + contrainte croisée `feedback_type ↔ reason_tag`.
- **Index composites de performance** :
  - `saved_perfumes_user_id_created_at_idx` sur `(user_id, created_at DESC)`
  - `saved_dupes_user_id_created_at_idx` sur `(user_id, created_at DESC)`
  - `idx_saved_predictions_user_created` sur `(user_id, created_at DESC)`
  - `idx_recommendation_feedback_user_ref` sur `(user_id, feedback_type, reference_perfume_id)` et `idx_recommendation_feedback_pair` sur `(feedback_type, reference_perfume_id, target_perfume_id)`.
- **Schéma interne `private` (non exposé à PostgREST)** :
  - `private.set_updated_at()` : met à jour `updated_at` avant chaque `UPDATE`.
  - `private.handle_new_user()` : `SECURITY DEFINER SET search_path = ''`, crée la fiche `public.profiles` à l'inscription avec `consent_accepted_at` et `consent_version`.
  - `private.apply_feedback_aggregate_delta()` & `private.sync_recommendation_feedback_aggregates()` : `SECURITY DEFINER SET search_path = ''`, `REVOKE ALL FROM public, anon, authenticated` ; maintiennent atomiquement les compteurs publics `up_votes` / `down_votes` sans aucune vue contournant la RLS ni fonction `SECURITY DEFINER` dans `public`.
- **Politiques Row Level Security (`21` policies sur les `6` tables)** :
  - `20` policies privées sur les `5` tables personnelles (`profiles`, `saved_perfumes`, `saved_dupes`, `saved_predictions`, `recommendation_feedback`) : `REVOKE ALL FROM anon`, `GRANT SELECT, INSERT, UPDATE, DELETE TO authenticated`, filtrage strict `(select auth.uid()) = id` / `user_id` avec `USING` + `WITH CHECK` explicites sur `UPDATE`.
  - `1` policy publique lecture seule (`SELECT TO anon, authenticated USING (true)`) sur `recommendation_feedback_aggregates` (0 % PII, écritures révoquées).
- **RPC RGPD Droit à l'oubli** :
  - `public.delete_my_account()` (`SECURITY DEFINER SET search_path = ''`), `REVOKE ALL FROM public, anon`, `GRANT EXECUTE TO authenticated` : vérifie `auth.uid() IS NOT NULL` puis exécute `DELETE FROM auth.users WHERE id = v_uid` (cascade complète sur les 5 tables personnelles + décrémentation atomique des agrégats via trigger `AFTER DELETE`).

---

## 4. Modèle Logique de Données (MLD) — Vue Hybride & DuckDB Gold (OLAP v1.3)

Entrepôt analytique matérialisé par `services/ml-pipeline/scripts/build_gold.py` dans `services/ml-pipeline/data/gold/mirat_oud.duckdb` (**`140,26 Mo`**, **`8` tables, `9` index, `4` vues**), monté en **lecture seule (`:ro`)** par `catalog-api` et `ml-service`, complété par le **cache & compteur de tendances hebdomadaires anonymes Redis 7.4** (`ZSET mirat:trending:weekly:<YYYY-WW>`, `TTL 14j`, 0 PII).

![Modèle Logique de Données Hybride v1.3 — Supabase OLTP et DuckDB Gold OLAP](./assets/mld_hybride_mirat_oud.svg)

```mermaid
erDiagram
    GOLD_CATALOG_PERFUMES ||--o| GOLD_SIMILARITY_CORPUS : "perfume_id (1:0..1)"
    GOLD_CATALOG_PERFUMES ||--o| GOLD_ML_PERFORMANCE_DATASET : "perfume_id (1:0..1)"
    GOLD_CATALOG_PERFUMES ||--o{ GOLD_DUPE_CURATED_GT : "reference_perfume_id & dupe_perfume_id"
    GOLD_CATALOG_PERFUMES ||--o{ GOLD_DUPE_EVAL_GT : "reference_perfume_id & dupe_perfume_id"
    GOLD_CATALOG_PERFUMES }o--o{ GOLD_NOTES_CATALOG : "all_note_names / canonical_note_ids"
    GOLD_NOTES_CATALOG }o--o| GOLD_NOTE_MOLECULES : "canonical_id (85 PubChem+Pyrfume)"
    GOLD_CATALOG_PERFUMES }o--o| GOLD_HOUSES_METADATA : "brand_normalized (160 Scento)"

    GOLD_CATALOG_PERFUMES {
        varchar perfume_id PK "140 237 lignes"
        varchar slug
        varchar name
        varchar brand
        varchar brand_normalized
        varchar search_text "Index recherche normalisé"
        double year
        varchar gender
        varchar concentration_type "10 valeurs canoniques"
        varchar source_lineage "ledecanteur | olgagmiufana1"
        boolean is_oriental_house "7 887 maisons orientales"
        varchar olfactory_family "5 familles canoniques"
        varchar accords_json
        varchar top_notes_json
        varchar middle_notes_json
        varchar base_notes_json
        varchar canonical_base_notes_json
        varchar_array canonical_note_ids
        varchar_array all_note_names
        integer note_count
        integer accord_count
        double rating_score "0..5"
        double longevity_score "1..5"
        double sillage_score "1..4"
        double price_per_100ml_eur "5..1500 (683 vérifiés)"
        varchar price_confidence "high | medium | none"
        double season_winter_pct
        varchar dominant_season
        double night_pct
        bigint popularity_magnitude
    }

    GOLD_SIMILARITY_CORPUS {
        varchar perfume_id PK "137 682 lignes (notes/accords non vides)"
        varchar brand_normalized
        varchar concentration_type
        boolean is_oriental_house "7 743 candidats orientaux"
        varchar olfactory_family
        varchar accords_json
        varchar canonical_top_notes_json
        varchar canonical_middle_notes_json
        varchar canonical_base_notes_json
        varchar_array canonical_note_ids
        double price_per_100ml_eur
        bigint popularity_magnitude
    }

    GOLD_ML_PERFORMANCE_DATASET {
        varchar perfume_id PK "78 286 lignes (votes cibles valides)"
        varchar brand_normalized
        varchar concentration_type
        boolean is_oriental_house
        varchar olfactory_family
        double longevity_score "1..5"
        boolean is_valid_longevity_target
        double sillage_score "1..4"
        boolean is_valid_sillage_target
        double season_winter_pct
        double season_spring_pct
        double season_summer_pct
        double season_autumn_pct
        boolean is_valid_season_target
        double day_pct
        double night_pct
        boolean is_valid_daypart_target
    }

    GOLD_DUPE_CURATED_GT {
        varchar pair_id PK "180 paires expertes (137 refs uniques)"
        varchar reference_perfume_id FK
        varchar dupe_perfume_id FK
        varchar match_grade "exact_clone | close_twist | inspired_by"
        integer relevance_score "1 | 2 | 3"
        boolean dupe_is_oriental "Toujours TRUE"
        double reference_price_100ml_eur
        double dupe_price_100ml_eur
    }

    GOLD_DUPE_EVAL_GT {
        varchar reference_perfume_id FK "9 562 paires communautaires"
        varchar dupe_perfume_id FK
        bigint up_votes
        bigint down_votes
        bigint net_votes
        double approval_ratio
    }

    GOLD_NOTES_CATALOG {
        varchar note_name PK "2 584 notes uniques"
        varchar note_slug UK
        varchar canonical_id FK "85 concepts canoniques (99,10 %)"
        varchar label_fr
        varchar facet_fr
        double volatility_score "0..1"
        varchar olfactory_family
        varchar orb_color_hex "#RRGGBB"
        varchar material_origin "natural | synthetic | accord (1 009 Scento)"
        boolean is_taxonomy_mapped
        bigint perfume_count
        varchar primary_tier "top | middle | base | flat"
        varchar asset_path "/ingredients/*.webp"
    }

    GOLD_NOTE_MOLECULES {
        varchar canonical_id PK "85 molécules (PubChem NIH + Pyrfume)"
        bigint pubchem_cid "CID unique vérifié"
        varchar inchikey "InChIKey standardisé (85/85)"
        varchar cas_number "CAS Pyrfume GoodScents (75/85)"
        varchar molecule_name
        varchar molecular_formula
        double molecular_weight "MW g/mol (r=-0,4019)"
        double xlogp "Lipophilie XLogP"
        double tpsa "Surface polaire TPSA"
        varchar pyrfume_descriptors "Descripteurs parfumeurs validés"
    }

    GOLD_HOUSES_METADATA {
        varchar brand_normalized PK "160 maisons Scento CC BY 4.0"
        varchar brand_name
        varchar country
        integer founded_year
        varchar house_type "arabian | niche | designer"
        varchar description
    }
```

### Inventaire des 8 Tables & 4 Vues Analytiques (`gold.*`)

| Objet DuckDB | Type | Volumétrie | Usage applicatif / ML |
| :--- | :---: | :---: | :--- |
| `gold.catalog_perfumes` | Table | `140 237` | Recherche `catalog-api`, fiches `/parfum/[id]`, **`683` prix vérifiés**, monitoring drift |
| `gold.similarity_corpus` | Table | `137 682` | Entraînement Stage-1 CSR (`85` concepts) & Stage-2 `CatBoost_PairLogit` (`7 743` orientaux) |
| `gold.ml_performance_dataset` | Table | `78 286` | Entraînement & benchmark CatBoost Tenue/Sillage/Saisonnalité (**`529` features**) |
| `gold.dupe_curated_ground_truth` | Table | `180` | Vérité terrain *zero-touch* (`138` références) & badges curatés |
| `gold.dupe_eval_ground_truth` | Table | `9 562` | Graphe communautaire pour entraînement GroupSplit LTR & badges UI |
| `gold.notes_catalog` | Table | `2 584` | Autocomplétion notes `/api/v1/notes`, **`85` concepts (`99,10 %` couv.)**, **`1 009` origines Scento** |
| `gold.note_molecules` | Table | **`85`** | Constantes physico-chimiques **PubChem PUG-REST + Pyrfume GoodScents** (`CID`, `InChIKey`, `CAS`, `MW`, `XLogP`, `TPSA`, `pyrfume_descriptors`) |
| `gold.houses_metadata` | Table | `160` | Métadonnées éditoriales **Scento (`CC BY 4.0`)** : pays, année, type `arabian`/`niche`, portrait |
| `gold.v_best_value_dupes` | Vue SQL | `33` | Paires curatées avec double prix vérifié (`10ml` EUR 2026 + eBay) — ratio & économie € |
| `gold.v_family_season_profile` | Vue SQL | `5` | Agrégats tenue/sillage/saisons par famille olfactive (`/api/v1/perfumes/families`) |
| `gold.v_oriental_houses_summary` | Vue SQL | `71` | Classement des 71 maisons orientales (`/api/v1/houses/oriental`) |
| `gold.v_top_community_dupes` | Vue SQL | `9 562` | Classement des paires communautaires par votes nets & approbation |

---

## 5. Contrôle d'Intégrité Automatisé (`data_contracts.py`)

Avant chaque permutation atomique de `mirat_oud.duckdb` et lors de chaque entraînement (`run_ml_training.py`), **24 assertions Pydantic** vérifient :
- Présence des **8 tables** et **4 vues** Gold ;
- **Conformité PI & RGPD** : 0 colonne interdite (`image_url`, `bottle_image`, `email`, `ip_address`, `password`…) ;
- Seuils volumétriques planchers (`catalog_perfumes >= 100k`, maisons orientales `>= 5 000`, `dupe_curated_ground_truth >= 150`, **`note_molecules >= 80`**, `houses_metadata >= 100`) ;
- Unicité et non-nullité de toutes les clés primaires ;
- Enums stricts (`5` familles olfactives, `10` types de concentration, `4` niveaux de confiance prix) et bornes numériques (`longevity ∈ [1, 5]`, `sillage ∈ [1, 4]`, `rating ∈ [0, 5]`, `price_per_100ml_eur ∈ [5, 1500]`, somme saisonnalité `= 1,0 ± 0,05`, PubChem `MW ∈ [50, 1000] g/mol`) ;
- Couverture canonique des mentions de notes **`>= 98,5 %`** (**`99,10 %`** observé) et **intégrité référentielle 100 %** sur `gold.dupe_curated_ground_truth`.
