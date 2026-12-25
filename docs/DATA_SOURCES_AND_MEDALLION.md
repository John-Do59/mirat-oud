# Sources de Données & Pipeline Médaillon (« Architecture 4 Briques 2026 »)
## Mir'at Oud (مِرْآة العُود) — *Oriental Fragrance & Dupe Intelligence*

Ce document détaille l'origine multi-natures des données (APIs REST HTTP, Open Data Hugging Face `CC BY 4.0`, jeux Kaggle, référentiels internes, DuckDB OLAP & Supabase OLTP), l'audit des sources retenues/écartées (`C1` / `C6`), la gouvernance de provenance (SHA-256, conformité PI & RGPD) et les règles exactes de transformation **Raw → Bronze → Silver → Gold** exécutées par `services/ml-pipeline/`.

---

## 1. Inventaire Multi-Natures des Sources de Données (`C1` RNCP37827)

Le pipeline combine **4 briques complémentaires** couvrant **4 natures techniques distinctes** (APIs REST HTTP temps réel, Open Data Hugging Face `CC BY 4.0`, fichiers Kaggle `CSV`/`JSONL` et bases relationnelles/analytiques) :

| Brique | Source / Artefact | Nature technique & Licence | Volume / Fraîcheur | Rôle précis dans Mir'at Oud |
| :---: | :--- | :--- | :---: | :--- |
| **Brique 1a** *(Socle)* | Kaggle `ledecanteur/fragrantica-perfumes` (`perfumes.csv`, `perfumes.jsonl`) | Fichiers CSV / JSONL (`kagglehub`) | **`140 237` fiches** *(dont `12 866` sorties 2025 & `7 047` sorties 2026)* | Socle principal : pyramide olfactive votée (Tête/Cœur/Fond), accords pondérés, histogrammes tenue/sillage/saisons/jour-nuit, graphe communautaire *« reminds me of »*. |
| **Brique 1b** *(Gap-fill)* | Kaggle `olgagmiufana1/fragrantica-com-fragrance-dataset` | Fichier CSV (`kagglehub`) | `69 946` IDs uniques | Enrichissement ciblé (*gap-fill*) : comble les accords (`mainaccord1..5`), descriptions, années et notes manquantes sans écraser les votes du socle. |
| **Brique 2** *(Prix 2024)* | Kaggle `kanchana1990/perfume-e-commerce-dataset-2024` | Fichier CSV (`kagglehub`) | `463` parfums retenus après filtres IQR | Base historique prix US/EU filtrée contre les décants (`< 25 ml`), coffrets et contrefaçons. |
| **Brique 3a** *(Taxonomie v3)* | `data/reference/notes_taxonomy.json` *(Git, v3.0)* | Référentiel JSON maison | **`85` concepts canoniques** (**`99,10 %`** couverture) | Palier « juste milieu » (passé de `45 → 55 → 85` concepts) unifiant `1 643 / 2 584` notes (`1 155 350 / 1 165 822` mentions, `0` concept `< 500`), corrigeant les fautes (*Cardamon*, *Cinammon*, *Gaiac Wood*, *Hiacynth*, *Marshamallow*, *Sandalowood*, *Vetyver*) tout en laissant volontairement hors taxonomie les `0,90 %` de notes fantaisie. |
| **Brique 3b** *(Vérité terrain)* | `data/reference/oriental_dupes_ground_truth.csv` *(Git)* | Référentiel CSV maison | **`180` paires expertes** (`138` refs) | Benchmark curaté *Zero-Touch* (*Original ↔ Dupe oriental*) strictement isolé de l'entraînement (`overlap = 0`). |
| **Brique 4a** *(FX Live)* | **Frankfurter API v2** (`https://api.frankfurter.dev/v2/rates?base=EUR&quotes=USD,GBP,AED,SAR`) | **API REST HTTP live** *(MIT / BCE, 0 clé)* | Temps réel (`2026-12`) | Remplace `fx_rates.json` statique par des taux officiels horodatés (**EUR → USD, GBP, AED Émirats, SAR Arabie Saoudite**), avec fallback hors-ligne en CI. |
| **Brique 4b** *(Chimie NIH + Pyrfume)* | **PubChem PUG-REST** (`pubchem.ncbi.nlm.nih.gov`) + **Pyrfume Data Archive** (`pyrfume/pyrfume-data` *GoodScents*, *Nature Sci Data* 2024) | **API REST scientifique + Open Science CSV** *(NIH Domaine public & MIT, 0 clé)* | **`85` molécules vérifiées** (`85/85` `InChIKey` • **`75/85`** `CAS` + descripteurs Pyrfume) | Récupère en batch `CID`, `InChIKey`, `MolecularWeight`, `XLogP`, `TPSA`, formule brute + descripteurs parfumeurs Pyrfume (`gold.note_molecules`), validant physiquement la volatilité (**$r = -0,4019$**, monotonie stricte **Fond `208,6` > Cœur `167,8` > Tête `157,1 g/mol`**). |
| **Brique 4c** *(Prix 2026)* | Hugging Face **`10ml/perfume-dupe-prices`** (`dupe-price-gap-2026-10.csv`) | **Open Data CSV hors-Kaggle** (`CC BY 4.0`) | **`267` paires EUR oct. 2026** → **`242`** matchs haute confiance | Multiplie par **5,5×** les paires curatées à double prix vérifié (`gold.v_best_value_dupes` : `6` → **`33`** paires) et porte le catalogue à **`683` prix vérifiés** (priorité EUR 2026). |
| **Brique 4d** *(Maisons & Matières)* | Hugging Face **`scento/perfume-database`** (`houses.csv` & `materials.csv`) | **Open Data CSV hors-Kaggle** (`CC BY 4.0`) | **`160` maisons** *(16 arabes/Golfe)* + **`420` matières** (nov. 2026) | Crée `gold.houses_metadata` (pays, année de fondation, catégorie, portrait) et enrichit **`1 009` notes** de `gold.notes_catalog` avec origine (`natural`/`synthetic`/`accord`) et description olfactive. |

### Sources auditées et écartées rationnellement (`C1` / `C6`)
- **Scraping massif de Parfumo / Basenotes** : **écarté (RED)** — restrictions contractuelles CGU / `robots.txt` et risque Propriété Intellectuelle.
- **Hugging Face `FragDBnet/fragrance-database`** : **écarté (YELLOW)** — échantillon gratuit restreint `CC BY-NC 4.0`, base complète commerciale payante et redondante avec nos `140 237` fiches.
- **Open Beauty Facts API v2 (`ODbL`)** : **écarté en v1 (YELLOW)** — couverture quasi nulle sur les maisons orientales du Golfe (*Lattafa, Armaf, French Avenue*).
- **APIs affiliées commerciales (Awin / CJ / Rakuten / eBay Browse)** : **inscrites en V2** (nécessitent un compte partenaire marchand).

### Conformité Propriété Intellectuelle & RGPD dès l'ingestion
- **Zéro scraping d'images tierces** : toute URL d'image de flacon (`picture`, `thumbnail`, `image_url`) est explicitement rejetée et interdite par `data_contracts.py` (`compliance_no_pii_or_scraped_images`). Les visuels sont 100 % propriétaires (`5` flacons `.webp` + `15` ingrédients détourés `.webp` + logo médaillon = `1,25 Mo`).
- **Zéro PII dans le pipeline Data/ML** : aucun identifiant personnel, avis nominatif ou e-mail n'est ingéré.
- **Traçabilité cryptographique & Attribution** : `ingest_raw.py`, `ingest_sources.py` et `ingest_external_apis.py` calculent un **manifeste SHA-256** (`manifest.json`) et enregistrent la licence / attribution (`CC BY 4.0`, MIT, NIH Public Domain) pour chaque source.

---

## 2. Flux d'Architecture Médaillon & Trajectoire d'Enrichissement (`v1 → v2 → v3`)

![Infographie Pipeline de Données Médaillon v3 et Évolution ML — Mir'at Oud](./assets/infographie_pipeline_data_ml.svg)

### Le « Pourquoi du Comment » : pourquoi 3 vagues d'enrichissement et pourquoi le palier `85` concepts ?

| Vague Data | Sources & Taxonomie | Problème concret résolu (*Pourquoi*) | Transformation appliquée (*Comment*) | Impact mesuré |
| :--- | :--- | :--- | :--- | :--- |
| **v1 (Socle initial)** | 1 source Kaggle (`ledecanteur`, `140 228` fiches), notes brutes | Données brutes inexploitables en l'état : `26 777` tenues `0.0` (0 vote), `0` prix, `0` chimie, variantes fragmentées (`Vanilla`, `Bourbon Vanilla`, `Vanila`). | Typage Bronze Parquet, conversion `0.0 → NaN`, retrait des URLs images tierces (PI). | Socle propre mais rappel dupes limité (`NDCG@10 = 0,286`). |
| **v2 (4 Briques — `55` concepts)** | + `olgagmiufana1` (gap-fill), eBay 2024 + HF `10ml`, `Frankfurter v2`, `PubChem NIH (55)`, HF `scento (160)`, `180` paires curatées | Manque d'accords/prix/métadonnées maisons et impossibilité de prouver physiquement la volatilité des notes. | Fusion `69 919` doublons, `55` concepts (`97,30 %`), filtres prix IQR (`680` prix), PubChem batch (`MW`, `XLogP`, `TPSA`). | `P@1` dupes `×2` (`41,61 %`), PubChem $r = -0,3773$, `33` paires EUR vérifiées. |
| **v3 (« Juste Milieu » — `85` concepts + Pyrfume)** | + **Pyrfume GoodScents (*Nature 2024*)** (`4 626` stimuli/behavior) + **PubChem `85/85`** + double cron `5` sources | Passer brutalement à `500` molécules sans lien catalogue aurait créé une forte sparsité (bruit sur NPMI/CatBoost), mais `55` macro-buckets fusionnaient des notes très distinctes (ex. *Poivre noir*, *Poivre rose*, *Gingembre*, *Gaïac*, *Cacao*, *Miel*, *Praline*). | Audit quantitatif (Notebook `07`) : extraction des **30 concepts `≥ 2 000` occurrences** (`0` concept `< 500`), correction fautes réelles (*Cardamon*, *Cinammon*, *Gaiac Wood*, *Ambrofix™*), jointure `InChIKey` + `CAS` Pyrfume, exclusion volontaire des `0,90 %` fantaisie. | **Couverture `99,10 %`**, **$r = -0,4019$** & **monotonie Fond `208,6` > Cœur `167,8` > Tête `157,1 g/mol`**, **`683` prix**, **`1 009` origines Scento**, **Layering `+3,24 pts` AUC (`0,6971`)**, **Reranker `2,2×` plus rapide (`0,83 ms`)**. |

```mermaid
flowchart TB
    subgraph RAW["Couche RAW (data/raw/ + data/reference/)"]
        R1["ledecanteur/fragrantica-perfumes\n(SHA-256 manifest)"]
        R2["olgagmiufana1/fragrantica\n(gap-fill 69 946 IDs)"]
        R3["perfume-e-commerce-2024\n+ Frankfurter API v2 (EUR/USD/GBP/AED/SAR)"]
        R4["notes_taxonomy.json (85, 99,10 %)\n+ oriental_dupes_ground_truth.csv (180)"]
        R5["PubChem PUG-REST (85 mols) + Pyrfume GoodScents (75/85)\n+ HF 10ml Prices (267 EUR) & Scento (160 maisons / 420 mat.)"]
    end

    subgraph BRONZE["Couche BRONZE (build_bronze.py -> Parquet typé 1:1)"]
        B1["perfumes_raw.parquet\n+ source_lineage + ingested_at"]
        B2["olga_raw.parquet"]
        B3["ecommerce_raw.parquet"]
    end

    subgraph SILVER["Couche SILVER (build_silver.py + taxonomy.py + price_matcher.py)"]
        S1["Déduplication déterministe & gap-fill Brique 1"]
        S2["Normalisation Unicode, 71 maisons orientales,\n5 familles olfactives & 10 concentrations"]
        S3["Canonisation notes v3 (85 concepts, 99,10 % couverture)\n+ volatilité physique + gardes d'exclusion"]
        S4["Appariement prix conservateur + 10ml EUR 2026\n(anti-contrefaçon, décants < 25 ml, IQR -> 683 prix)"]
    end

    subgraph GOLD["Couche GOLD (build_gold.py -> Parquet + mirat_oud.duckdb)"]
        G1["8 tables analytiques + 4 vues SQL\n(140 237 parfums, 140,26 Mo)"]
        G2["24 Data Contracts Pydantic\n(data_contracts.py --strict)"]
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
    R5 --> S4
    S3 --> G1
    S4 --> G1
    R4 --> G1
    R5 --> G1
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
3. **Canonisation des notes v3 & Gardes d'exclusion (`taxonomy.py`)** :
   - Résout les variantes d'orthographe et d'origine (y compris *Cardamon*, *Cinammon*, *Gaiac Wood*, *Hiacynth*, *Marshamallow*, *Ambrofix™*, *Pelargonium*, *Sandalowood*, *Vetyver*, *Vanila*, *Myrhh*) vers **85 concepts canoniques** (couverture : **`99,10 %`** des `1 165 822` mentions de notes du catalogue, contre `97,30 %` en v2 et `93,68 %` en v1 ; `0` concept sous-peuplé `< 500` mentions). Les `0,90 %` restants (notes marketing fantaisie) sont volontairement conservés hors taxonomie pour éviter le bruit artificiel.
   - **Gardes d'exclusion anti-collision** testés unitairement (`test_taxonomy_and_pricing.py` & `test_external_sources.py`) : *Tuberose* (`tuberose`), *Rosemary* (`rosemary_basil`) et *Palisander Rosewood* (`woody_notes`) ne collident jamais avec `rose` ; *Cloudberry* ne collide jamais avec `oud` ; *Vanilla Orchid* ne collide pas avec `vanilla`.
   - Chaque concept canonique porte un score de **volatilité physique `[0, 1]`** validé par **PubChem + Pyrfume** (**$r = -0,4019$** avec la masse molaire `MW`, monotonie stricte **Fond `208,6 g/mol` > Cœur `167,8 g/mol` > Tête `157,1 g/mol`**), une couleur d'orbe hexadécimale et un chemin d'asset `.webp`.
4. **Appariement Prix E-commerce Conservateur + Retail EUR 2026 (`price_matcher.py`)** :
   - Rejette systématiquement : les marques contrefaites/obfusquées (`AS SHOW`, `Unbranded`, `A-v-entus`…), les coffrets/lotions (`Gift Set`), les décants/échantillons (`< 25 ml`), les annonces aberrantes (`< 8 €`), et les outliers statistiques (filtrage **IQR**).
   - Normalise les devises (`USD`, `GBP`, `AED`, `SAR` → `EUR`) via les taux live **Frankfurter API v2** (`fx_rates.json`) et fusionne prioritairement les prix retail EUR d'octobre 2026 issus de Hugging Face **`10ml/perfume-dupe-prices`** (`CC BY 4.0`, `242` matchs haute confiance).
   - Résultat : **`683` parfums avec prix vérifiés** (`33` paires curatées à double prix vérifié dans `gold.v_best_value_dupes`, ex. *MFK BR540 350 € vs Lattafa Ana Abiyedh Rouge 33 €* = **-90,6 %**), et **`price_confidence = 'none'`** (`NULL`) sur les autres — **zéro prix inventé**.
5. **Agrégation des histogrammes communautaires** :
   - Calcul de la moyenne pondérée pour la tenue (`1..5`), le sillage (`1..4`), les 4 saisons (`winter`, `spring`, `summer`, `autumn` normalisées en simplexe de somme `1,0`) et le ratio Jour/Nuit. Un parfum à 0 vote reste `NaN` (jamais imputé à 0).

### 3.3 Couche Gold (`build_gold.py`) & Reconstruction Atomique
- Matérialise les **8 tables Parquet** (`catalog_perfumes`, `similarity_corpus`, `ml_performance_dataset`, `dupe_eval_ground_truth`, `dupe_curated_ground_truth`, `notes_catalog`, `note_molecules`, `houses_metadata`) et construit `gold/mirat_oud.duckdb` (`140,26 Mo`) dans un fichier temporaire, exécute les **24 Data Contracts** (`data_contracts.py` — seuil `>= 98,5 %` couverture, `>= 80` molécules), puis permute atomiquement le fichier DuckDB en place. L'ensemble des **5 sources externes sans clé** (`Frankfurter`, `Pyrfume`, `PubChem`, `HF 10ml`, `HF Scento`) est rafraîchi automatiquement par le double cron `.github/workflows/data-refresh.yml` (`automated_refresh.py`).

---

## 4. Commandes reproductibles

```bash
# 1. Ingérer les APIs REST externes (Frankfurter v2 + PubChem) & Hugging Face CC BY 4.0 (10ml + Scento)
services/ml-pipeline/.venv/bin/python services/ml-pipeline/scripts/ingest_external_apis.py

# 2. (Optionnel) Télécharger les 3 sources brutes Kaggle + manifestes SHA-256
services/ml-pipeline/.venv/bin/python services/ml-pipeline/scripts/ingest_sources.py --sources primary olga ecommerce

# 3. Exécuter le pipeline Médaillon complet (Bronze -> Silver -> Gold + DuckDB)
services/ml-pipeline/.venv/bin/python services/ml-pipeline/scripts/run_medallion.py

# 4. Valider les 24 contrats de données Gold
services/ml-pipeline/.venv/bin/python services/ml-pipeline/scripts/data_contracts.py --strict
```
