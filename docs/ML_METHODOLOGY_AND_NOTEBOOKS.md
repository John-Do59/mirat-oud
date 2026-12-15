# Méthodologie Machine Learning & Guide des 5 Notebooks
## Mir'at Oud (مِرْآة العُود) — *Oriental Fragrance & Dupe Intelligence*

Ce document présente l'intégralité de la démarche scientifique Machine Learning de **Mir'at Oud** — de l'exploration initiale jusqu'aux modèles Champions en production (**v3/v4**) — ainsi que le contenu détaillé des **5 notebooks Jupyter** versionnés dans `services/ml-pipeline/notebooks/`.

---

## 1. Vue d'ensemble des 2 Systèmes ML en Production

| Système ML | Architecture Champion | Artefact servi | Métriques clés (Test Hold-Out / Zero-Touch) | Latence inférence |
| :--- | :--- | :--- | :--- | :---: |
| **Moteur 1 — Recherche de Dupes Orientaux (v4)** | **Two-Stage** : Stage-1 Cosine CSR (`3 301` dims) → Top-60 → Stage-2 **LightGBM LambdaRank** (`24` features hybrides) | `all_perfumes_matrix.npz`, `oriental_candidates_matrix.npz`, `reranker_model.txt` *(Booster texte natif, 0 pickle)* | Zero-Touch Curated (`137` refs) : **`P@1 = 38,69 %`** (+89,3 %), **`HitRate@10 = 68,61 %`**, **`Graded NDCG@10 = 0,5014`** (+51,5 %) | Stage-1 `< 3 ms` + Stage-2 **`1,13 ms`** |
| **Moteur 2 — Prédiction Tenue, Sillage & Saisonnalité (v3)** | **3 modèles CatBoost** (`486` features) + **Exact TreeSHAP natif** | `longevity_catboost.cbm`, `sillage_catboost.cbm`, `seasonality_catboost.cbm` | Tenue **`R² = 0,5396`** (`Spearman = 0,7417`, `60,7 %` du Noise Ceiling) • Sillage **`R² = 0,4571`** (`Spearman = 0,6870`) • Saison Top-1 **`58,15 %`** / Top-2 **`86,92 %`** • Jour/Nuit **`82,40 %`** • SHAP additivity **`0.0`** | `< 15 ms` (avec TreeSHAP exact) |

---

## 2. Protocole Scientifique Anti-Fuite (*Zero-Leakage Protocol*)

La crédibilité professionnelle du projet repose sur des garde-fous stricts vérifiés par tests automatisés (`test_reranker.py`, `ci_quality_gate.py`) :

1. **Isolation absolue du jeu curaté (*Zero-Touch External Benchmark*)** :
   - Les `137` parfums de référence du fichier curaté `oriental_dupes_ground_truth.csv` (`180` paires expertes) sont **strictement exclus** des ensembles d'entraînement et de validation du Re-ranker (`overlap_train_vs_external = 0`, `overlap_val_vs_external = 0`).
2. **Découpage par groupe (`GroupSplit`)** :
   - Toutes les paires associées à un même parfum de référence appartiennent exclusivement au même split (`3 808` références train / `761` val / `509` test interne hold-out ; `overlap_train_vs_internal_test = 0`).
3. **Zéro fuite par votes communautaires** :
   - Aucune colonne issue des votes *« reminds me of »* (`up_votes`, `down_votes`, `approval_ratio`) n'est jamais utilisée en entrée du modèle (`uses_community_votes_as_features = False`).
4. **Hygiène textuelle TF-IDF** :
   - Avant vectorisation TF-IDF des descriptions (`reranker_features.py`), `clean_description_for_tfidf()` supprime le nom de la marque, le nom du parfum, l'année de sortie et le nom du parfumeur pour empêcher le modèle de mémoriser des identifiants au lieu du profil olfactif.
5. **Parité Training-Serving verrouillée en CI** :
   - `tests/test_training_serving_parity.py` vérifie à chaque PR que `ml-pipeline/scripts/` (entraînement) et `ml-service/app/services/` (inférence sans `scikit-learn`) génèrent des contrats de features identiques et des vecteurs numériques égaux à `atol = 1e-5`.

---

## 3. Démarche Pas-à-Pas par Modèle

### 3.1 Moteur 1 — Moteur de Dupes Orientaux (v2 → v3 → Two-Stage v4)

1. **Étape 1 — Stage-1 Sparse Cosine Retrieval (`train_similarity.py`)** :
   - Construction de matrices creuses L2-normalisées combinant 3 espaces : notes brutes pondérées par pyramide (**Fond `0,50` > Cœur `0,35` > Tête `0,15`**), notes canoniques (45 familles), et accords principaux.
   - Grid search sur **12 configurations** (v2 sans taxonomie vs v3 avec taxonomie, avec/sans pondération IDF et métadonnées).
   - **Gagnant Stage-1 (`v3_raw25_canon30_acc45_no_idf`)** : `25 %` notes brutes + `30 %` notes canoniques + `45 %` accords (`3 301` dimensions).
   - Amélioration v2 → v3 : `Curated NDCG@10` passe de `0,2861` à **`0,3309`** (+15,7 %), et le rappel dans le Top-60 atteint **`69,34 %`** (plafond théorique du Stage-2).

2. **Étape 2 — Stage-2 Learning-to-Rank Re-ranker (`train_reranker.py`)** :
   - Sur le pool des Top-60 candidats orientaux retournés par Stage-1, calcul vectorisé en `< 1,5 ms` de **24 features hybrides** :
     - *Signaux Stage-1 (4)* : `stage1_cosine`, `stage1_rank_inv`, `stage1_score_gap_to_top1`, `stage1_score_zscore`.
     - *Similarités fines (4)* : `raw_notes_cosine`, `canon_notes_cosine`, `accords_cosine`, `desc_tfidf_cosine`.
     - *Recouvrements pyramide (7)* : Jaccard Fond/Cœur/Tête/Canon/Accords + comptages partagés.
     - *Cohérence métier & temporelle (7)* : même famille, même sous-famille, compatibilité genre, même concentration, écart de volatilité, écart d'années, `cand_released_after_ref` *(un dupe sort quasi-systématiquement après l'original !)*.
     - *Priors catalogue (2)* : `cand_log_popularity`, `cand_rating_score`.
   - **Benchmark de 7 modèles LTR** (LightGBM LambdaRank, CatBoost PairLogit, LogisticRegression, ablations sans priors).
   - **Champion retenu : `LightGBM_LambdaRank_FullHybrid`** (exporté en Booster texte natif `reranker_model.txt`, zéro `scikit-learn`, zéro `pickle`) :

| Benchmark | Métrique | Stage-1 v3 | Stage-2 v4 (Champion) | Gain |
| :--- | :--- | :---: | :---: | :---: |
| Test Interne Hold-Out (`509` refs) | `NDCG@10` | `0,2593` | **`0,3488`** | **+34,5 %** |
| Test Interne Hold-Out (`509` refs) | `Precision@1` | `21,61 %` | **`32,42 %`** | **+50,0 %** |
| Test Interne Hold-Out (`509` refs) | `HitRate@10` | `42,44 %` | **`50,69 %`** | **+8,3 pts** |
| **Zero-Touch Curated (`137` refs)** | **`Precision@1`** | `20,44 %` | **`38,69 %`** | **+89,3 %** |
| **Zero-Touch Curated (`137` refs)** | **`HitRate@10`** | `56,93 %` | **`68,61 %`** | **+11,7 pts** |
| **Zero-Touch Curated (`137` refs)** | **`Graded NDCG@10`** | `0,3309` | **`0,5014`** | **+51,5 %** |

---

### 3.2 Moteur 2 — Prédiction Tenue, Sillage & Saisonnalité (`train_performance.py`, `benchmark_models.py`)

1. **Feature Engineering (`486` features — `features.py`)** :
   - 4 catégorielles natives (`olfactory_family`, `gender`, `concentration_type`, `brand_grouped`).
   - 12 méta-features numériques dont **`mean_note_volatility`** (corrélation physique mesurée **$r = -0,3493$** avec la tenue : plus une formule est riche en notes de fond lourdes peu volatiles, meilleure est sa tenue !), ratio notes de fond/tête, année de sortie, maison orientale.
   - `75` accords principaux + `45` concepts canoniques `canon:*` + `350` notes fines `note:*`.
2. **Benchmark Multi-Modèles (6 familles — `benchmark_models.py`)** :

| Rang | Modèle (Famille) | Tenue RMSE | Tenue $R^2$ | Tenue Spearman | Sillage RMSE | Sillage $R^2$ | Exact SHAP natif |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **#1** | **CatBoost** *(Oblivious Trees)* | **`0,3611`** | **`0,5396`** | **`0,7417`** | **`0,2934`** | **`0,4571`** | **Oui (exact)** |
| #2 | LightGBM *(Leaf-wise GBDT)* | `0,3655` | `0,5281` | `0,7281` | `0,2969` | `0,4441` | Non |
| #3 | Ridge *(Linéaire L2)* | `0,3820` | `0,4847` | `0,7036` | `0,3142` | `0,3775` | Non |
| #4 | HistGradientBoosting *(sklearn)* | `0,4022` | `0,4286` | `0,6562` | `0,3260` | `0,3296` | Non |
| #5 | RandomForest *(Bagging)* | `0,4219` | `0,3712` | `0,6107` | `0,3405` | `0,2689` | Non |
| #6 | DummyMean *(Baseline)* | `0,5323` | `-0,0007` | `0,0000` | `0,3982` | `0,0000` | — |

3. **Validation du Plafond de Bruit (*Noise Ceiling*)** :
   - Variance d'échantillonnage des votes humains calculée à partir des histogrammes bruts : plafond théorique `R²_max = 0,8889` (tenue) et `0,8529` (sillage).
   - CatBoost atteint **60,7 % (tenue)** et **53,6 % (sillage)** du maximum théoriquement prédictible.
4. **Explicabilité Exacte TreeSHAP** :
   - Erreur maximale d'additivité vérifiée : **`0.0`** (`base_value + sum(shap_values) == prediction`).
   - Top drivers globaux physiquement cohérents : `brand_grouped`, `mean_note_volatility`, `concentration_type`, `accord:amber`, `canon:oud`, `canon:vanilla`, `accord:citrus` (impact négatif sur la tenue).

---

## 4. Guide Complet des 5 Notebooks Jupyter (`services/ml-pipeline/notebooks/`)

> Tous les notebooks sont validés par `ci_quality_gate.py` : format `nbformat >= 4`, syntaxe Python AST 100 % valide, et **sorties systématiquement vidées avant commit** (hygiène Git / reproductibilité).

| # | Notebook | Cellules | Objectif & Analyses clés |
| :---: | :--- | :---: | :--- |
| **01** | [`01_eda_fragrantica.ipynb`](../services/ml-pipeline/notebooks/01_eda_fragrantica.ipynb) | 17 *(9 code)* | **Exploration & Audit Médaillon** : bilan `raw → bronze → silver → gold`, pièges de qualité identifiés, distribution des 5 familles olfactives et des 71 maisons orientales, analyse du graphe communautaire de dupes, distributions statistiques des cibles (tenue, sillage, saisonnalité) et requêtes analytiques DuckDB `:ro`. |
| **02** | [`02_dupe_similarity_experiments.ipynb`](../services/ml-pipeline/notebooks/02_dupe_similarity_experiments.ipynb) | 11 *(5 code)* | **Expérimentations Similarité (v1/v2)** : benchmark des pondérations pyramide Notes × Accords × IDF, mesure de latence d'inférence creuse CSR, recherche interactive de dupes orientaux via DuckDB + matrice creuse, et analyse qualitative d'erreurs sur les top paires communautaires. |
| **03** | [`03_catboost_performance_shap.ipynb`](../services/ml-pipeline/notebooks/03_catboost_performance_shap.ipynb) | 13 *(6 code)* | **Benchmark Multi-Modèles & TreeSHAP** : comparaison 6 familles + ablation composition seule + calcul du **Noise Ceiling**, analyse des résidus tenue/sillage, matrice de confusion saisonnalité & jour/nuit, **SHAP Beeswarm global** et **SHAP Waterfalls locaux** sur des parfums iconiques. |
| **04** | [`04_3bricks_enrichment_and_v3_benchmarks.ipynb`](../services/ml-pipeline/notebooks/04_3bricks_enrichment_and_v3_benchmarks.ipynb) | 12 *(6 code)* | **Audit 3 Briques & Champions v3** : gains quantitatifs de la fusion Brique 1 + Prix Brique 2 + Taxonomie/Curated Brique 3, grid search des 12 configurations Similarité v2 vs v3, re-benchmark complet des 6 familles sur `486` features, et validation physique de la volatilité canonique ($r = -0,3493$). |
| **05** | [`05_two_stage_reranking_v4.ipynb`](../services/ml-pipeline/notebooks/05_two_stage_reranking_v4.ipynb) | 6 *(3 code)* | **Two-Stage Learning-to-Rank v4** : leaderboard complet sur Internal Hold-Out (`509` refs) & Zero-Touch Curated (`137` refs), audit zéro-fuite (`overlap = 0`), importance des 24 features LambdaRank, et contrôles qualitatifs avant/après re-ranking (*Aventus → CDNIM*, *Oud for Greatness → Oud for Glory*, *Althaïr → Liquid Brun*). |

---

## 5. Orchestration Reproductible (`run_ml_training.py`)

Un seul script rejoue l'intégralité du cycle ML + MLOps v4 en 6 étapes :

```bash
services/ml-pipeline/.venv/bin/python services/ml-pipeline/scripts/run_ml_training.py
# [1/6] Gold Data Contracts (20 checks Pydantic)
# [2/6] Stage-1 Similarity v3
# [3/6] CatBoost + TreeSHAP Performance v3
# [4/6] Stage-2 Zero-Leakage LTR Re-ranker v4
# [5/6] Freeze PSI/KS Drift Reference Baseline
# [6/6] Sync Experiments & @champion Models -> MLflow SQLite Registry
```
