# Méthodologie Machine Learning & Guide des 7 Notebooks
## Mir'at Oud (مِرْآة العُود) — *Oriental Fragrance & Dupe Intelligence*

Ce document présente l'intégralité de la démarche scientifique Machine Learning de **Mir'at Oud** — de l'exploration initiale jusqu'aux **3 systèmes ML Champions v3 (`85` concepts + Pyrfume GoodScents)** — incluant notre protocole d'entraînement (**Hold-Out + contrôle Validation Croisée 5-Fold**), nos comparaisons face aux **modèles linéaires simples** (`Ridge`, `LogisticRegression`), notre **explicabilité Exact TreeSHAP sur les 3 moteurs**, ainsi que le guide détaillé des **7 notebooks Jupyter** versionnés dans `services/ml-pipeline/notebooks/`.

---

## 1. Vue d'ensemble des 3 Systèmes ML en Production (Promotion MLflow v4 — 85 concepts)

| Système ML | Architecture Champion | Artefact servi | Métriques clés (Test Hold-Out / Zero-Touch / Split-Perfume) | Explicabilité & Latence |
| :--- | :--- | :--- | :--- | :---: |
| **Moteur 1 — Recherche de Dupes Orientaux (v4.2)** | **Two-Stage** : Stage-1 Cosine CSR (`85` concepts + accords) → Top-60 → Stage-2 **`CatBoost_PairLogit_FullHybrid`** (`24` features hybrides) | `all_perfumes_matrix.npz`, `oriental_candidates_matrix.npz`, `reranker_model.cbm` *(natif CatBoost C++, 0 pickle, 0 sklearn)* | Zero-Touch Curated (`137` refs) : **`P@1 = 41,61 %`** *(**`×2,11`** vs Stage-1, **`+4,38 pts`** vs `LogisticRegression`)*, **`HitRate@5 = 64,23 %`**, **`HitRate@10 = 67,88 %`**, **`HitRate@20 = 70,07 %`**, **`Graded NDCG@10 = 0,5087`**, **`MRR@20 = 0,5052`** • Internal Test (`509` refs) : **`NDCG@10 = 0,3591`** | **Exact TreeSHAP (`1,69×10⁻¹⁴`)** • Stage-1 `< 3 ms` + Stage-2 **`0,83 ms`** *(2,2× plus rapide)* |
| **Moteur 2 — Prédiction Tenue, Sillage & Saisonnalité (v3.2)** | **3 modèles CatBoost** (**`529` features** dont **`85` concepts** + 3 descripteurs physico-chimiques **PubChem NIH + Pyrfume**) + **Exact TreeSHAP natif** | `longevity_catboost.cbm`, `sillage_catboost.cbm`, `seasonality_catboost.cbm` | Tenue **`R² = 0,5398`** (`RMSE = 0,3610`, `MAE = 0,2745`, `Spearman = 0,7424`, `60,73 %` du Noise Ceiling) • Sillage **`R² = 0,4572`** (`Spearman = 0,6878`, `53,61 %`) • Saison Top-1 **`58,58 %`** / **Top-2 `87,37 %`** • Jour/Nuit **`82,42 %`** | **Exact TreeSHAP (`0,0`)** • `< 15 ms` |
| **Moteur 3 — Simulateur de Layering Oriental (v1.2)** | **Modèle Statistique Non-Supervisé `Smoothed_NPMI`** (**`85` concepts** × `65` accords, `41 238` formules Gold) + **Simulation Contrefactuelle CatBoost + Exact TreeSHAP** | `models/layering_v1/affinity_matrix.json` *(JSON pur, 0 pickle, 0 scikit-learn)* + modèles CatBoost v3.2 | Split-Perfume Zero-Leakage (`9 000` paires) : **`ROC-AUC = 0,6971`** *(+3,24 pts vs v2)*, **`PR-AUC = 0,2981`** (**+78,8 %** vs hasard), **`Top-1 = 35,87 %`** (**2,15× hasard**), **`NDCG@5 = 0,6709`** | **Analytique NPMI + TreeSHAP contrefactuel (`0,0`)** • `2,07 µs/paire` / `< 20 ms` / `< 90 ms` |

### Évolution complète : Modèles v1 (première version) → v2 (`55` concepts) → v3 `@champion` (`85` concepts)

![Infographie Pipeline de Données Médaillon v3 et Évolution ML — Mir'at Oud](./assets/infographie_pipeline_data_ml.svg)

![Infographie Pédagogique ML : Entraînement, 5-Fold CV, Re-ranker 2 Étages & TreeSHAP](./assets/infographie_entrainement_cv_shap.svg)

| Moteur IA | **v1 — Première version (Baseline)** | **v2 — 4 Briques (`55` concepts)** | **v3 — `@champion` Actuel (`85` concepts + Pyrfume, MLflow `v4`)** | Pourquoi ce champion l'emporte |
| :--- | :--- | :--- | :--- | :--- |
| **Moteur 1 — Dupes Orientaux** | Stage-1 Cosinus notes brutes sans taxonomie (`Curated NDCG@10 = 0,2861`, `P@1 ≈ 17 %`) | Two-Stage v4.1 : `LightGBM_LambdaRank_FullHybrid` (`reranker_model.txt`, `P@1 = 41,61 %`, `Hit@10 = 67,15 %`, `Hit@20 = 67,88 %`, `NDCG@10 = 0,5068`, `1,83 ms`) | Two-Stage v4.2 : **`CatBoost_PairLogit_FullHybrid`** (`reranker_model.cbm`, `P@1 = 41,61 %` **`×2,11`**, **`Hit@5 = 64,23 %`**, **`Hit@10 = 67,88 %`**, **`Hit@20 = 70,07 %`**, **`NDCG@10 = 0,5087`**, Internal `0,3591`, **`0,83 ms`**) | Détrône `LogisticRegression` (`+4,38 pts` P@1) et LightGBM sur tous les indicateurs (`overlap = 0`), **`2,2×` plus rapide** (C++ natif, 0 pickle) + **TreeSHAP exact (`1,69e-14`)**. |
| **Moteur 2 — Performance & Saison** | Dummy (`R² = 0,000`) → Ridge linéaire (`R² = 0,4847`) → CatBoost v2 `486f` sans PubChem (`Saison Top-2 = 86,92 %`) | CatBoost v3.1 `499f` + PubChem `55` ($r = -0,3773$) : Tenue `R² = 0,5412`, Sillage `0,4568`, Saison Top-2 `86,89 %`, Jour/Nuit `82,37 %` | **CatBoost v3.2 `529f` + PubChem/Pyrfume `85`** ($r = -0,4019$, monotonie parfaite) : Tenue **`R² = 0,5398`** (`60,73 %` Noise Ceiling, `Spearman = 0,7424`), **Sillage `R² = 0,4572`**, **Saison Top-2 `87,37 %`**, **Jour/Nuit `82,42 %`**, TreeSHAP `0.0` | Bat `Ridge` (IC 95 % Bootstrap disjoints + `+6,9 pts` en 5-Fold CV), `6×` plus rapide que LightGBM en inférence, TreeSHAP exact natif et parité `0.0`. |
| **Moteur 3 — Layering Oriental** | Hasard (`AUC = 0,500`, `Top-1 = 16,7 %`) → Baseline `Jaccard` (`AUC = 0,5529`, `Top-1 = 21,47 %`) | `Smoothed_NPMI` v1.1 (`55` concepts) : `ROC-AUC = 0,6647`, `PR-AUC = 0,2756` (`+65,3 %`), `Top-1 = 33,40 %` (`2,0×`), `NDCG@5 = 0,6501` | **`Smoothed_NPMI` v1.2 (`85` concepts)** : **`ROC-AUC = 0,6971` (`+3,24 pts`)**, **`PR-AUC = 0,2981` (`+78,8 %`)**, **`Top-1 = 35,87 %` (`2,15×` hasard)**, **`NDCG@5 = 0,6709`**, `2,07 µs/paire` + contrefactuel CatBoost `529f` | La séparation des 30 grands concepts (`≥ 2 000` occurrences) affine drastiquement les synergies réelles sans diluer le support statistique (`min = 673`). |

---

## 2. Protocole d'Entraînement, Validation Croisée 5-Fold & Anti-Fuite (*Zero-Leakage*)

### 2.1 Pourquoi Hold-Out Stratifié / GroupSplit en production + Validation Croisée 5-Fold en audit ?
- **En production (`train_performance.py`, `train_reranker.py`) :** découpages **Hold-Out Stratifié `80/10/10`** (Moteur 2, avec `10 %` Val dédié à l'**Early Stopping** + Bootstrap 95 % sur `300` tirages) et **`GroupSplit 75/15/10`** + `137` références externes *Zero-Touch* (Moteur 1). Sur nos volumes (`57 599` parfums tenue, `5 078` références dupes), le Hold-Out + Early Stopping offre une variance minime, un seul fichier `.cbm` ultra-léger en RAM, et divise par **5** le temps CPU (**Green IT**).
- **En contrôle scientifique de stabilité (Notebooks `03` & `05`) :** nous exécutons une **Validation Croisée 5-Fold** sur les deux moteurs supervisés :
  - **Moteur 2 — 5-Fold `StratifiedKFold` (`10 000` parfums × `529` features) :** `CatBoost` **`R² = 0,4689 ± 0,0084`** (`RMSE = 0,3904 ± 0,0062`) devant `Ridge_L2` linéaire (`0,3995 ± 0,0068`) et `LightGBM OHE` (`0,3958 ± 0,0132`).
  - **Moteur 1 — 5-Fold `GroupKFold` (`5 078` références, `0` overlap curaté) :** `LightGBM_LambdaRank` (`NDCG@10 = 0,3592 ± 0,0081`) et `CatBoost_PairLogit` (`0,3534 ± 0,0082` à 250 arbres, montant à `0,3591` avec budget 800 arbres + Early Stopping) devancent systématiquement `LogisticRegression` (`0,3408 ± 0,0106`) et `Stage1_Cosine` (`0,2553 ± 0,0085`).

### 2.2 Les 5 garde-fous Zero-Leakage vérifiés automatiquement en CI
1. **Isolation absolue du jeu curaté (*Zero-Touch External Benchmark*)** : les `137` parfums de référence de `oriental_dupes_ground_truth.csv` (`180` paires) sont exclus du train et de la validation (`overlap_train_vs_external = 0`, `overlap_val_vs_external = 0`).
2. **Découpage par groupe (`GroupSplit`)** : `3 808` références train / `761` val / `509` test interne hold-out (`overlap_train_vs_internal_test = 0`).
3. **Zéro fuite par votes communautaires** : `uses_community_votes_as_features = False`.
4. **Hygiène textuelle TF-IDF** : `clean_description_for_tfidf()` supprime marque, nom, année et parfumeur avant vectorisation.
5. **Parité Training-Serving verrouillée en CI** : `test_training_serving_parity.py` vérifie l'égalité numérique des **`529` features** (`atol = 1e-5`, `max_diff = 0.00e+00`).

---

## 3. Démarche Pas-à-Pas & Benchmarks Détaillés

### 3.1 Moteur 1 — Re-ranker Two-Stage v4.2 (`train_similarity.py`, `train_reranker.py`)
1. **Stage-1 Sparse Cosine Retrieval (`< 3 ms`)** : matrice CSR `137 682 × 3 331` (`25 %` notes brutes Fond `0,50` / Cœur `0,35` / Tête `0,15` + `30 %` **`85` concepts canoniques** couvrant `99,10 %` + `45 %` accords). Filtre `7 743` candidats orientaux en Top-60 (plafond de rappel **`70,80 %`**).
2. **Stage-2 Learning-to-Rank Re-ranker (`0,83 ms` — Benchmark complet des 7 modèles incluant `LogisticRegression`)** :

| Rang | Modèle (Famille) | Int. `NDCG@10` | Curaté `P@1` | Curaté `Hit@10` | Curaté `Hit@20` | Curaté `NDCG@10` | Curaté `MRR@20` |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **#1** | **`CatBoost_PairLogit_FullHybrid`** *(GBDT Pairwise, 24f — **Champion v4.2**)* | **`0,3591`** | **`41,61 %`** | **`67,88 %`** | `70,07 %` | **`0,5087`** | **`0,5052`** |
| #2 | `LightGBM_LambdaRank_FullHybrid` *(GBDT Listwise, 24f)* | `0,3573` | `40,88 %` | `67,88 %` | `70,07 %` | `0,5061` | `0,5043` |
| #3 | `CatBoost_YetiRank_FullHybrid` *(GBDT YetiRank, 24f)* | `0,3468` | `40,15 %` | `66,42 %` | `70,07 %` | `0,5001` | `0,4983` |
| **#4** | **`LogisticRegression_FullHybrid`** *(Classification Logistique Linéaire, 24f)* | `0,3388` | `37,23 %` | `67,15 %` | **`70,80 %`** | `0,4870` | `0,4745` |
| #5 | `CatBoost_YetiRank_OlfactoryOnly` *(22f sans priors)* | `0,2899` | `21,90 %` | `59,85 %` | `63,50 %` | `0,3639` | `0,3356` |
| #6 | `LightGBM_LambdaRank_OlfactoryOnly` *(22f sans priors)* | `0,2953` | `20,44 %` | `59,12 %` | `64,23 %` | `0,3485` | `0,3172` |
| #7 | `Stage1_Baseline_v3` *(Cosinus Creux seul)* | `0,2623` | `19,71 %` | `54,74 %` | `61,31 %` | `0,3219` | `0,3077` |

3. **Explicabilité Exact TreeSHAP du Moteur 1** (`8 220` paires *Zero-Touch*, **`max_additivity_error = 1,69 × 10⁻¹⁴`**) : Top drivers globaux `cand_log_popularity` (`1,01`), `desc_tfidf_cosine` (`0,39`), `canon_jaccard` (`0,38`), `year_gap` (`0,35`), `top_notes_jaccard` (`0,26`). Exemple local vérifié : *Initio Oud for Greatness (`53641`) → Lattafa Oud for Glory (`64948`)* (`#1`, score **`+7,83`**).

### 3.2 Moteur 2 — Prédiction Tenue, Sillage & Saisonnalité (`train_performance.py`, `benchmark_models.py`)
1. **Feature Engineering (`529` features — `features.py`)** : `4` catégorielles natives + `15` méta-features (dont **3 descripteurs physico-chimiques PubChem NIH + Pyrfume** sur `85` molécules : **$r = -0,4019$**, monotonie parfaite **Fond `208,6` > Cœur `167,8` > Tête `157,1 g/mol`**) + `75` accords + **`85` concepts canoniques** + `350` notes fines.
2. **Benchmark Multi-Modèles (6 familles) & Champion v3.2 (`529` features)** :

| Rang | Modèle (Famille) | Tenue RMSE *(IC 95 %)* | Tenue $R^2$ | Tenue Spearman | Sillage RMSE | Sillage $R^2$ | Exact SHAP natif |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **#1** | **CatBoost v3.2 (`529`f + PubChem/Pyrfume)** | **`0,3610`** *(`[0,352 ; 0,369]`)* | **`0,5398`** | **`0,7424`** | **`0,2934`** | **`0,4572`** | **Oui (natif `0.0`)** |
| #2 | LightGBM *(Leaf-wise GBDT)* | `0,3655` *(`[0,357 ; 0,375]`)* | `0,5281` | `0,7281` | `0,2969` | `0,4441` | Non |
| **#3** | **`Ridge` *(Régression Linéaire L2)*** | `0,3820` *(`[0,373 ; 0,392]`)* | `0,4847` | `0,7036` | `0,3142` | `0,3775` | Non |
| #4 | HistGradientBoosting *(sklearn)* | `0,4022` *(`[0,394 ; 0,411]`)* | `0,4286` | `0,6562` | `0,3260` | `0,3296` | Non |
| #5 | RandomForest *(Bagging)* | `0,4219` *(`[0,414 ; 0,430]`)* | `0,3712` | `0,6107` | `0,3405` | `0,2689` | Non |
| #6 | DummyMean *(Baseline)* | `0,5321` *(`[0,522 ; 0,541]`)* | `-0,0007` | `0,0000` | `0,3982` | `0,0000` | — |

3. **Plafond de Bruit (*Noise Ceiling*) & TreeSHAP** : `R²_max = 0,8889` (tenue) et `0,8529` (sillage) → CatBoost v3.2 capture **`60,73 %` (tenue, `MAE = 0,2745`)** et **`53,61 %` (sillage, `MAE = 0,2247`)** du signal théoriquement prédictible (`Saison Top-1 = 58,58 %`, **`Top-2 = 87,37 %`**, **`Jour/Nuit = 82,42 %`**), avec erreur d'additivité TreeSHAP **`= 0.0`**.

### 3.3 Moteur 3 — Simulateur de Layering Oriental (`train_layering_affinity.py`, `layering_engine.py`)
1. **Modèle Non-Supervisé `Smoothed_NPMI` (`85` concepts, `41 238` formules Gold)** : aucun label inventé ; lissage shrinkage (`min_pair_support = 25`) exporté en JSON pur (`236 Ko`, 0 pickle).
2. **Benchmark Zero-Leakage de 5 Modèles (*Split-Perfume Volatility Recovery*, `85` concepts, `9 000` paires)** :

| Rang | Modèle (Famille Non-Supervisée) | ROC-AUC | PR-AUC | Top-1 Acc. | NDCG@5 | Latence / paire |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: |
| **#1** | **`Smoothed_NPMI`** *(Information Mutuelle — **Champion v1.2**)* | **`0,6971`** | **`0,2981`** | **`35,87 %`** | **`0,6709`** | **`2,07 µs`** |
| #2 | `Hybrid_NPMI_SVD` *(65 % NPMI + 35 % SVD)* | `0,6883` | `0,2863` | `36,33 %` | `0,6785` | `2,06 µs` |
| #3 | `TruncatedSVD_k12` *(Factorisation Matricielle, 12 dims)* | `0,6643` | `0,2630` | `33,53 %` | `0,6619` | `2,23 µs` |
| #4 | `TFIDF_Cosine` *(Vectorisation TF-IDF + Cosinus)* | `0,5601` | `0,1941` | `22,07 %` | `0,5613` | `2,32 µs` |
| #5 | `Jaccard_Cooccurrence` *(Baseline Co-occurrence)* | `0,5529` | `0,1912` | `21,47 %` | `0,5516` | `2,15 µs` |
| — | *Hasard théorique (1 positif / 6 candidats)* | *0,5000* | *0,1667* | *16,7 %* | *0,4890* | — |

3. **Production & Contrefactuel SHAP** : score composite (`40 %` NPMI + `22 %` Notes Ponts + `20 %` Volatilité physique + `18 %` Anti-Doublon) + simulation contrefactuelle **CatBoost v3.2 (`529` features) + Exact TreeSHAP (`0.0`)** sur la tenue, le sillage et la saisonnalité du duo.

---

## 4. Guide Complet des 7 Notebooks Jupyter (`services/ml-pipeline/notebooks/`)

> Tous les **7 notebooks** suivent une trame pédagogique uniforme **0 emoji** (*Titre → Contexte & Objectifs → Hypothèses → Explications avant chaque cellule de code → Constat après chaque étape → Tableaux & graphiques matplotlib/seaborn → Conclusion & Verdict des hypothèses*), ont été **exécutés de bout en bout sans erreur**, puis vidés avant commit et validés par `ci_quality_gate.py` (`nbformat >= 4`, AST Python 100 % valide, `outputs == []`).

| # | Notebook | Cellules | Objectif & Analyses clés |
| :---: | :--- | :---: | :--- |
| **01** | [`01_eda_fragrantica.ipynb`](../services/ml-pipeline/notebooks/01_eda_fragrantica.ipynb) | 17 *(9 code)* | **Exploration & Audit Médaillon** : bilan `raw → bronze → silver → gold`, pièges de qualité identifiés, distribution des 5 familles olfactives et des 71 maisons orientales, analyse du graphe communautaire de dupes, distributions statistiques des cibles et requêtes DuckDB `:ro`. |
| **02** | [`02_dupe_similarity_experiments.ipynb`](../services/ml-pipeline/notebooks/02_dupe_similarity_experiments.ipynb) | 11 *(5 code)* | **Expérimentations Similarité (Stage-1)** : benchmark des pondérations pyramide Notes × Accords × IDF, mesure de latence d'inférence creuse CSR (`< 3 ms`), recherche interactive de dupes orientaux et analyse qualitative d'erreurs. |
| **03** | [`03_catboost_performance_shap.ipynb`](../services/ml-pipeline/notebooks/03_catboost_performance_shap.ipynb) | 12 *(5 code)* | **Benchmark Multi-Modèles (`Ridge` vs Arbres), 5-Fold `StratifiedKFold` CV, Noise Ceiling & TreeSHAP (`529`f)** : explication simple des métriques, comparaison live 5 familles, contrôle **5-Fold CV** (`moy ± std`), Noise Ceiling (`0,889`), résidus et **TreeSHAP global + waterfall local**. |
| **04** | [`04_3bricks_enrichment_and_v3_benchmarks.ipynb`](../services/ml-pipeline/notebooks/04_3bricks_enrichment_and_v3_benchmarks.ipynb) | 15 *(8 code)* | **Audit 4 Briques (2026) & Champions v3.1** : gains quantitatifs des 4 briques (Kaggle + **Frankfurter API v2** + **PubChem NIH** + **HF `10ml` & `scento` CC BY 4.0**), passage `45 → 55` concepts (`97,30 %`), prix vérifiés et preuve physico-chimique PubChem. |
| **05** | [`05_two_stage_reranking_v4.ipynb`](../services/ml-pipeline/notebooks/05_two_stage_reranking_v4.ipynb) | 12 *(5 code)* | **Re-ranker Two-Stage v4.2 (`CatBoost_PairLogit`), 5-Fold `GroupKFold` CV & Exact TreeSHAP Moteur 1** : explication simple du Re-ranker & métriques, export natif `.cbm` sans pickle (`0,83 ms`), contrôle **5-Fold `GroupKFold`**, leaderboard **7 modèles** (dont `LogisticRegression`), et **Exact TreeSHAP Moteur 1 (`1,69e-14`)** + waterfall *Oud for Greatness → Oud for Glory*. |
| **06** | [`06_layering_affinity_benchmark_and_shap.ipynb`](../services/ml-pipeline/notebooks/06_layering_affinity_benchmark_and_shap.ipynb) | 12 *(6 code)* | **Simulateur de Layering Oriental (Moteur 3 v1.2)** : matrice `Smoothed_NPMI`, benchmark Zero-Leakage de 5 modèles (*Split-Perfume*, `9 000` paires), heatmap des synergies & conflits, simulation contrefactuelle CatBoost + Exact TreeSHAP et trajectoire Cold-Start V1 → HITL V2. |
| **07** | [`07_taxonomy_v3_pyrfume_data_audit_and_ml_arbitration.ipynb`](../services/ml-pipeline/notebooks/07_taxonomy_v3_pyrfume_data_audit_and_ml_arbitration.ipynb) | 19 *(6 code)* | **Audit Qualité Data Complet, Taxonomie v3 (`55 → 85` concepts + Pyrfume GoodScents), Contrats Gold & Arbitrage MLflow des 3 Moteurs** : `.info()`, `.describe()`, doublons, nettoyage, gardes anti-collision, couverture **`99,10 %`**, validation physique PubChem+Pyrfume (**$r = -0,4019$**, monotonie `208,6 > 167,8 > 157,1 g/mol`), `24/24` contrats, 5 sources automatisées SHA-256, arbitrage **v2 (`55`) vs v3 (`85`)** et parité `529` features (`max_diff = 0.00e+00`). |

---

## 5. Orchestration Reproductible (`run_ml_training.py`)

Un seul script rejoue l'intégralité du cycle ML + MLOps v4.2 (3 systèmes ML) en 7 étapes automatisées :

```bash
services/ml-pipeline/.venv/bin/python services/ml-pipeline/scripts/run_ml_training.py
# [1/6]  Gold Data Contracts (24 checks Pydantic)
# [2/6]  Stage-1 Similarity v3.2 (85 concepts)
# [3/6]  CatBoost + TreeSHAP Performance v3.2 (529 features + PubChem NIH / Pyrfume)
# [4/6]  Stage-2 Zero-Leakage LTR Re-ranker v4.2 (CatBoost_PairLogit .cbm + TreeSHAP)
# [4B/6] Model 3 Oriental Layering Affinity (Smoothed_NPMI 85 concepts + 5-Model Benchmark)
# [5/6]  Freeze PSI/KS Drift Reference Baseline
# [6/6]  Sync Experiments & @champion Models -> MLflow SQLite Registry
```
