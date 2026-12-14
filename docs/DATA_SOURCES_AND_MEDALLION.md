# Sources de Données & Pipeline Médaillon (« Combo 3 Briques »)
## Mir'at Oud (مِرْآة العُود) — *Oriental Fragrance & Dupe Intelligence*

Ce document détaille l'origine des données, la gouvernance de provenance (SHA-256, conformité PI & RGPD) et les règles exactes de transformation **Raw → Bronze → Silver → Gold** exécutées par `services/ml-pipeline/`.

---

## 1. Inventaire des Sources de Données (« Combo 3 Briques »)

Pour couvrir à la fois la richesse olfactive, la couverture des maisons orientales récentes, la transparence prix et l'évaluation scientifique du moteur de dupes, le pipeline combine **3 briques complémentaires** :

| Brique | Source / Fichier | Type | Volume brut | Rôle précis dans Mir'at Oud |
| :---: | :--- | :---: | :---: | :--- |
| **Brique 1a** *(Socle)* | Kaggle `ledecanteur/fragrantica-perfumes` (`perfumes.csv`, `perfumes.jsonl`) | CSV / JSONL (`kagglehub`) | ~140k fiches | Socle principal : pyramide olfactive votée (Tête/Cœur/Fond), accords pondérés, histogrammes tenue/sillage/saisonnalité/jour-nuit, graphe communautaire *« reminds me of »*. |
| **Brique 1b** *(Gap-fill)* | Kaggle `olgagmiufana1/fragrantica-com-fragrance-dataset` | CSV (`kagglehub`) | `69 946` IDs uniques | Enrichissement ciblé (*gap-fill*) : comble les accords (`mainaccord1..5`), descriptions, années et notes manquantes sur les fiches incomplètes sans écraser les votes du socle. |
| **Brique 2** *(Prix)* | Kaggle `kanchana1990/perfume-e-commerce-dataset-2024` + `data/reference/fx_rates.json` | CSV + JSON taux FX | Annonces e-commerce US/EU | Estimation conservatrice du **prix normalisé `/ 100 ml` en EUR**, calcul du ratio Original/Dupe et de l'économie estimée. |
| **Brique 3a** *(Taxonomie)* | `services/ml-pipeline/data/reference/notes_taxonomy.json` *(versionné Git)* | JSON maison | **45 concepts canoniques** | Unifie les variantes brutes (*Madagascar Vanilla*, *Bourbon Vanilla* → `vanilla`), fournit la traduction FR, la **volatilité physique `[0,1]`**, la couleur d'orbe Liquid Glass et le visuel `.webp`. |
| **Brique 3b** *(Vérité terrain)* | `services/ml-pipeline/data/reference/oriental_dupes_ground_truth.csv` *(versionné Git)* | CSV maison | **180 paires expertes** (`137` refs) | Benchmark curaté *Original ↔ Dupe oriental* (Lattafa, Armaf, Rasasi, Afnan, Maison Alhambra, French Avenue, Al Haramain…) avec grades (`exact_clone`, `close_twist`, `inspired_by`, score `1..3`). |

### Conformité Propriété Intellectuelle & RGPD dès l'ingestion
- **Zéro scraping d'images tierces** : toute URL d'image de flacon (`picture`, `thumbnail`, `image_url`) est explicitement rejetée et interdite par `data_contracts.py` (`compliance_no_pii_or_scraped_images`). Les visuels sont 100 % propriétaires (`5` flacons `.webp` + `15` ingrédients détourés `.webp` + logo médaillon = `1,25 Mo`).
- **Zéro PII dans le pipeline Data/ML** : aucun identifiant personnel, avis nominatif ou e-mail n'est ingéré.
- **Traçabilité cryptographique** : `ingest_raw.py` et `ingest_sources.py` calculent un **manifeste SHA-256** (`manifest.json`) sur chaque fichier brut téléchargé.

---

## 2. Flux d'Architecture Médaillon (`Raw → Bronze → Silver → Gold`)

```mermaid
flowchart TB
    subgraph RAW["Couche RAW (data/raw/ + data/reference/)"]
        R1["ledecanteur/fragrantica-perfumes\n(SHA-256 manifest)"]
        R2["olgagmiufana1/fragrantica\n(gap-fill 69 946 IDs)"]
        R3["perfume-e-commerce-2024\n+ fx_rates.json"]
        R4["notes_taxonomy.json (45)\n+ oriental_dupes_ground_truth.csv (180)"]
    end

    subgraph BRONZE["Couche BRONZE (build_bronze.py -> Parquet typé 1:1)"]
        B1["perfumes_raw.parquet\n+ source_lineage + ingested_at"]
        B2["olga_raw.parquet"]
        B3["ecommerce_raw.parquet"]
    end

    subgraph SILVER["Couche SILVER (build_silver.py + taxonomy.py + price_matcher.py)"]
        S1["Déduplication déterministe & gap-fill Brique 1"]
        S2["Normalisation Unicode, 71 maisons orientales,\n5 familles olfactives & 10 concentrations"]
        S3["Canonisation notes (45 concepts, 93,68 % couverture)\n+ volatilité physique + gardes d'exclusion"]
        S4["Appariement prix conservateur\n(anti-contrefaçon, décants < 25 ml, IQR -> 464 prix)"]
    end

    subgraph GOLD["Couche GOLD (build_gold.py -> Parquet + mirat_oud.duckdb)"]
        G1["6 tables analytiques + 4 vues SQL\n(140 237 parfums, 136,85 Mo)"]
        G2["20 Data Contracts Pydantic\n(data_contracts.py --strict)"]
        G3["Atomic Rebuild-and-Swap\n(os.replace vers mirat_oud.duckdb)"]
    end

    R1 --> B1
    R2 --> B2
    R3 --> B3
    B1 --> S1
    B2 --> S1
    S1 --> S2
    R4 --> S3
    S2 --> S3
    B3 --> S4
    S3 --> G1
    S4 --> G1
    R4 --> G1
    G1 --> G2 --> G3
```

---

## 3. Règles métier détaillées par couche

### 3.1 Couche Bronze (`services/ml-pipeline/scripts/build_bronze.py`)
- Convertit les fichiers bruts hétérogènes (CSV, JSONL, listes sérialisées Python parsées de façon sûre via `ast.literal_eval`) en fichiers **Apache Parquet** typés avec métadonnées d'ingestion (`source`, `ingested_at_utc`).
- Ne supprime aucune ligne valide et conserve les champs bruts pour l'auditabilité.

### 3.2 Couche Silver (`build_silver.py`, `taxonomy.py`, `price_matcher.py`)
1. **Fusion & déduplication Brique 1** :
   - Clé canonique `perfume_id` (identifiant Fragrantica) complétée par normalisation `(brand_normalized, name_normalized)`.
   - Le socle `ledecanteur` conserve la priorité sur les histogrammes votés ; `olgagmiufana1` complète les accords principaux (`mainaccord1..5`), années ou descriptions manquantes (`source_lineage` tracé).
2. **Détection des Maisons Orientales & Familles Olfactives** :
   - Référentiel de **71 maisons orientales** reconnues (`Lattafa Perfumes`, `Armaf`, `Rasasi`, `Afnan`, `Al Haramain`, `Maison Alhambra`, `Swiss Arabian`, `Arabian Oud`, `French Avenue`, `Zimaya`, `Ajmal`, `Khadlaj`, `Amouage`, `Nishane`, etc.) → **`7 887` parfums orientaux** dans Gold.
   - Classification déterministe en **5 familles olfactives canoniques** alignées avec les contraintes `CHECK` de Supabase (`amber_oriental`, `woody_spicy`, `floral_powdery`, `fresh_citrus`, `gourmand`).
   - Extraction de la **concentration** en **10 types canoniques** (`extrait`, `parfum`, `elixir`, `edp_intense`, `edp`, `edt`, `edc`, `oil_attar`, `mist`, `unknown`) depuis le nom/type du parfum.
3. **Canonisation des notes & Gardes d'exclusion (`taxonomy.py`)** :
   - Résout les variantes d'orthographe et d'origine vers **45 concepts canoniques** (couverture : **`93,68 %`** des mentions de notes du catalogue).
   - **Gardes d'exclusion anti-collision** testés unitairement (`test_taxonomy_and_pricing.py`) : *Tuberose* (`white_florals`), *Rosemary* (`aromatic_herbs`) et *Palisander Rosewood* (`woody_notes`) ne collident jamais avec `rose` ; *Cloudberry* ne collide jamais avec `oud` ; *Vanilla Orchid* ne collide pas avec `vanilla`.
   - Chaque concept canonique porte un score de **volatilité physique `[0, 1]`** (agrumes volatils `~0,90` vs oud/ambre/vanille tenaces `~0,10`), une couleur d'orbe hexadécimale et un chemin d'asset `.webp`.
4. **Appariement Prix E-commerce Conservateur (`price_matcher.py`)** :
   - Rejette systématiquement : les marques contrefaites/obfusquées (`AS SHOW`, `Unbranded`, `A-v-entus`…), les coffrets/lotions (`Gift Set`), les décants/échantillons (`< 25 ml`), les annonces aberrantes (`< 8 €`), et les outliers statistiques (filtrage **IQR**).
   - Normalise les devises en EUR via `fx_rates.json` et ramène au prix équivalent **100 ml** (`price_per_100ml_eur`).
   - Résultat : **464 parfums avec prix vérifiés** (`115` confiance `high`, `349` confiance `medium`), et **`price_confidence = 'none'`** (NULL) sur les autres — **zéro prix inventé**.
5. **Agrégation des histogrammes communautaires** :
   - Calcul de la moyenne pondérée pour la tenue (`1..5`), le sillage (`1..4`), les 4 saisons (`winter`, `spring`, `summer`, `autumn` normalisées en simplexe de somme `1,0`) et le ratio Jour/Nuit. Un parfum à 0 vote reste `NaN` (jamais imputé à 0).

### 3.3 Couche Gold (`build_gold.py`) & Reconstruction Atomique
- Matérialise les **6 tables Parquet** et construit `gold/mirat_oud.duckdb` dans un fichier temporaire, exécute les **20 Data Contracts** (`data_contracts.py`), puis permute atomiquement le fichier DuckDB en place.

---

## 4. Commandes reproductibles

```bash
# 1. Télécharger les 3 sources brutes Kaggle + manifestes SHA-256
services/ml-pipeline/.venv/bin/python services/ml-pipeline/scripts/ingest_sources.py --sources primary olga ecommerce

# 2. Exécuter le pipeline Médaillon complet (Bronze -> Silver -> Gold + DuckDB)
services/ml-pipeline/.venv/bin/python services/ml-pipeline/scripts/run_medallion.py

# 3. Valider les 20 contrats de données Gold
services/ml-pipeline/.venv/bin/python services/ml-pipeline/scripts/data_contracts.py --strict
```
