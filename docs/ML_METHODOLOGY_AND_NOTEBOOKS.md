# Méthodologie Machine Learning & Guide des 7 Notebooks
## Mir'at Oud (مِرْآة العُود) — *Oriental Fragrance & Dupe Intelligence*

Ce document présente l'intégralité de la démarche scientifique Machine Learning de **Mir'at Oud** — de l'exploration initiale jusqu'aux **3 systèmes ML Champions v3 (`85` concepts + Pyrfume GoodScents)** — ainsi que le contenu détaillé des **7 notebooks Jupyter** versionnés dans `services/ml-pipeline/notebooks/`.

---

## 1. Vue d'ensemble des 3 Systèmes ML en Production (Promotion MLflow v3 — 85 concepts)

| Système ML | Architecture Champion | Artefact servi | Métriques clés (Test Hold-Out / Zero-Touch / Split-Perfume) | Latence inférence |
| :--- | :--- | :--- | :--- | :---: |
| **Moteur 1 — Recherche de Dupes Orientaux (v4.2)** | **Two-Stage** : Stage-1 Cosine CSR (`85` concepts + accords) → Top-60 → Stage-2 **`CatBoost_PairLogit_FullHybrid`** (`24` features hybrides) | `all_perfumes_matrix.npz`, `oriental_candidates_matrix.npz`, `reranker_model.cbm` *(natif CatBoost, 0 pickle, 0 sklearn)* | Zero-Touch Curated (`137` refs) : **`P@1 = 41,61 %`** *(**`×2,11`** vs Stage-1)*, **`HitRate@5 = 64,23 %`**, **`HitRate@10 = 67,88 %`**, **`HitRate@20 = 70,07 %`**, **`Graded NDCG@10 = 0,5087`** • Internal Test (`509` refs) : **`NDCG@10 = 0,3591`** | Stage-1 `< 3 ms` + Stage-2 **`0,83 ms`** *(2,2× plus rapide)* |
| **Moteur 2 — Prédiction Tenue, Sillage & Saisonnalité (v3.2)** | **3 modèles CatBoost** (**`529` features** dont **`85` concepts** + 3 descripteurs physico-chimiques **PubChem NIH + Pyrfume**) + **Exact TreeSHAP natif** | `longevity_catboost.cbm`, `sillage_catboost.cbm`, `seasonality_catboost.cbm` | Tenue **`R² = 0,5398`** (`Spearman = 0,7424`, `60,73 %` du Noise Ceiling) • Sillage **`R² = 0,4572`** (`Spearman = 0,6878`, `53,61 %`) • Saison Top-1 **`58,58 %`** / **Top-2 `87,37 %`** • Jour/Nuit **`82,42 %`** • SHAP additivity **`0.0`** | `< 15 ms` (avec TreeSHAP exact) |
| **Moteur 3 — Simulateur de Layering Oriental (v1.2)** | **Modèle Statistique Non-Supervisé `Smoothed_NPMI`** (**`85` concepts** × `65` accords, `41 238` formules Gold) + **Simulation Contrefactuelle CatBoost + Exact TreeSHAP** | `models/layering_v1/affinity_matrix.json` *(JSON pur, 0 pickle, 0 scikit-learn)* + modèles CatBoost v3.2 | Split-Perfume Zero-Leakage (`9 000` paires) : **`ROC-AUC = 0,6971`** *(+3,24 pts vs v2)*, **`PR-AUC = 0,2981`** (**+78,8 %** vs hasard), **`Top-1 = 35,87 %`** (**2,15× hasard**), **`NDCG@5 = 0,6709`** | `2,07 µs/paire` (NPMI) • `< 20 ms` (Simulation + SHAP) • `< 90 ms` (Scan orientaux/attars) |

### Évolution complète : Modèles v1 (première version) → v2 (`55` concepts) → v3 `@champion` (`85` concepts)

![Infographie Pipeline de Données Médaillon v3 et Évolution ML — Mir'at Oud](./assets/infographie_pipeline_data_ml.svg)

| Moteur IA | **v1 — Première version (Baseline)** | **v2 — 4 Briques (`55` concepts)** | **v3 — `@champion` Actuel (`85` concepts + Pyrfume, MLflow `v4`)** | Pourquoi ce champion l'emporte |
| :--- | :--- | :--- | :--- | :--- |
| **Moteur 1 — Dupes Orientaux** | Stage-1 Cosinus notes brutes sans taxonomie (`Curated NDCG@10 = 0,2861`, `P@1 ≈ 17 %`) | Two-Stage v4.1 : `LightGBM_LambdaRank_FullHybrid` (`reranker_model.txt`, `P@1 = 41,61 %`, `Hit@10 = 67,15 %`, `Hit@20 = 67,88 %`, `NDCG@10 = 0,5068`, `1,83 ms`) | Two-Stage v4.2 : **`CatBoost_PairLogit_FullHybrid`** (`reranker_model.cbm`, `P@1 = 41,61 %` **`×2,11`**, **`Hit@5 = 64,23 %`**, **`Hit@10 = 67,88 %`**, **`Hit@20 = 70,07 %`**, **`NDCG@10 = 0,5087`**, Internal `0,3591`, **`0,83 ms`**) | Détrône LightGBM sur tous les indicateurs de rappel/ranking (`overlap = 0`) tout en étant **`2,2×` plus rapide** (natif C++, 0 pickle, 0 `sklearn`). |
| **Moteur 2 — Performance & Saison** | Dummy (`R² = 0,000`) → Ridge (`R² = 0,4847`) → CatBoost v2 `486f` sans PubChem (`Saison Top-2 = 86,92 %`) | CatBoost v3.1 `499f` + PubChem `55` ($r = -0,3773$) : Tenue `R² = 0,5412`, Sillage `0,4568`, Saison Top-2 `86,89 %`, Jour/Nuit `82,37 %` | **CatBoost v3.2 `529f` + PubChem/Pyrfume `85`** ($r = -0,4019$, monotonie parfaite) : Tenue **`R² = 0,5398`** (`60,73 %` Noise Ceiling, `Spearman = 0,7424`), **Sillage `R² = 0,4572`**, **Saison Top-2 `87,37 %`**, **Jour/Nuit `82,42 %`**, TreeSHAP `0.0` | Capture plus de signal en sillage et saisonnalité avec une validation physico-chimique plus forte et une parité Training-Serving exacte (`max_diff = 0.0`). |
| **Moteur 3 — Layering Oriental** | Hasard (`AUC = 0,500`, `Top-1 = 16,7 %`) → Baseline `Jaccard` (`AUC = 0,5529`, `Top-1 = 21,47 %`) | `Smoothed_NPMI` v1.1 (`55` concepts) : `ROC-AUC = 0,6647`, `PR-AUC = 0,2756` (`+65,3 %`), `Top-1 = 33,40 %` (`2,0×`), `NDCG@5 = 0,6501` | **`Smoothed_NPMI` v1.2 (`85` concepts)** : **`ROC-AUC = 0,6971` (`+3,24 pts`)**, **`PR-AUC = 0,2981` (`+78,8 %`)**, **`Top-1 = 35,87 %` (`2,15×` hasard)**, **`NDCG@5 = 0,6709`**, `2,07 µs/paire` + contrefactuel CatBoost `529f` | La séparation des 30 grands concepts (`≥ 2 000` occurrences) affine drastiquement les synergies réelles sans diluer le support statistique (`min = 673`). |

Voir le détail complet, les tests d'hypothèses (`H1–H5`) et les graphiques comparatifs dans le **Notebook `07_taxonomy_v3_pyrfume_data_audit_and_ml_arbitration.ipynb`**.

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
   - Construction de matrices creuses L2-normalisées combinant 3 espaces : notes brutes pondérées par pyramide (**Fond `0,50` > Cœur `0,35` > Tête `0,15`**), notes canoniques (**55 familles**, couverture `97,30 %` des mentions), et accords principaux.
   - Grid search sur **12 configurations** (v2 sans taxonomie vs v3 avec taxonomie, avec/sans pondération IDF et métadonnées).
   - **Gagnant Stage-1 (`v3_raw25_canon30_acc45_no_idf`)** : `25 %` notes brutes + `30 %` notes canoniques + `45 %` accords.
   - Amélioration v2 → v3.1 : `Curated NDCG@10` passe de `0,2861` à **`0,3336`** (`Hit@10 = 57,66 %`, `P@1 = 20,44 %`), et le rappel dans le Top-60 alimente le pool Stage-2.

2. **Étape 2 — Stage-2 Learning-to-Rank Re-ranker (`train_reranker.py`)** :
   - Sur le pool des Top-60 candidats orientaux retournés par Stage-1, calcul vectorisé en `< 2 ms` de **24 features hybrides** :
     - *Signaux Stage-1 (4)* : `stage1_cosine`, `stage1_rank_inv`, `stage1_score_gap_to_top1`, `stage1_score_zscore`.
     - *Similarités fines (4)* : `raw_notes_cosine`, `canon_notes_cosine`, `accords_cosine`, `desc_tfidf_cosine`.
     - *Recouvrements pyramide (7)* : Jaccard Fond/Cœur/Tête/Canon/Accords + comptages partagés.
     - *Cohérence métier & temporelle (7)* : même famille, même sous-famille, compatibilité genre, même concentration, écart de volatilité, écart d'années, `cand_released_after_ref` *(un dupe sort quasi-systématiquement après l'original !)*.
     - *Priors catalogue (2)* : `cand_log_popularity`, `cand_rating_score`.
   - **Benchmark de 7 modèles LTR** (LightGBM LambdaRank, CatBoost PairLogit, LogisticRegression, ablations sans priors).
   - **Champion retenu (v4.2, `85` concepts — Notebook `07`) : `CatBoost_PairLogit_FullHybrid`** (exporté en binaire natif C++ `reranker_model.cbm`, zéro `scikit-learn`, zéro `pickle`, **`0,83 ms`**, soit **`2,2×` plus rapide** que LightGBM `1,83 ms`) :

| Benchmark | Métrique | Stage-1 v3.2 | Stage-2 v4.2 (Champion) | Gain |
| :--- | :--- | :---: | :---: | :---: |
| Test Interne Hold-Out (`509` refs) | `NDCG@10` | `0,2623` | **`0,3591`** | **+36,9 %** |
| Test Interne Hold-Out (`509` refs) | `Precision@1` | `22,40 %` | **`32,42 %`** | **+44,7 %** |
| Test Interne Hold-Out (`509` refs) | `HitRate@10` | `42,44 %` | **`52,26 %`** | **+9,8 pts** |
| **Zero-Touch Curated (`137` refs)** | **`Precision@1`** | `19,71 %` | **`41,61 %`** | **`×2,11` (+21,9 pts)** |
| **Zero-Touch Curated (`137` refs)** | **`HitRate@10`** | `54,74 %` | **`67,88 %`** | **+13,1 pts** |
| **Zero-Touch Curated (`137` refs)** | **`HitRate@20`** | `61,31 %` | **`70,07 %`** | **+8,8 pts** |
| **Zero-Touch Curated (`137` refs)** | **`Graded NDCG@10`** | `0,3219` | **`0,5087`** | **+58,0 %** |
| **Zero-Touch Curated (`137` refs)** | **`MRR@20`** | `0,3058` | **`0,5067`** | **+65,7 %** |

---

### 3.2 Moteur 2 — Prédiction Tenue, Sillage & Saisonnalité (`train_performance.py`, `benchmark_models.py`)

1. **Feature Engineering (`499` features — `features.py`)** :
   - 4 catégorielles natives (`olfactory_family`, `gender`, `concentration_type`, `brand_grouped`).
   - 15 méta-features numériques dont **`mean_note_volatility`** + **3 descripteurs physico-chimiques réels issus de l'API PubChem PUG-REST (NIH)** : **`mean_molecular_weight`** (masse molaire moyenne en g/mol), **`mean_xlogp`** (lipophilie) et **`mean_tpsa`** (surface polaire topologique). Validation physique empirique sur les `55` molécules aromatiques de référence : corrélation négative significative entre volatilité experte et masse molaire (**$r = -0,3773$** ; notes de fond `211,9 g/mol` vs cœur `160,1 g/mol` et tête `168,1 g/mol`).
   - `75` accords principaux + **`55` concepts canoniques `canon:*`** + `350` notes fines `note:*`.
2. **Benchmark Multi-Modèles (6 familles — `benchmark_models.py`) & Champion v3.1 (`499` features)** :

| Rang | Modèle (Famille) | Tenue RMSE | Tenue $R^2$ | Tenue Spearman | Sillage RMSE | Sillage $R^2$ | Exact SHAP natif |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **#1** | **CatBoost v3.1 (`499` features + PubChem)** | **`0,3604`** | **`0,5412`** | **`0,7434`** | **`0,2934`** | **`0,4568`** | **Oui (exact)** |
| #2 | LightGBM *(Leaf-wise GBDT, 486f)* | `0,3655` | `0,5281` | `0,7281` | `0,2969` | `0,4441` | Non |
| #3 | Ridge *(Linéaire L2, 486f)* | `0,3820` | `0,4847` | `0,7036` | `0,3142` | `0,3775` | Non |
| #4 | HistGradientBoosting *(sklearn, 486f)* | `0,4022` | `0,4286` | `0,6562` | `0,3260` | `0,3296` | Non |
| #5 | RandomForest *(Bagging, 486f)* | `0,4219` | `0,3712` | `0,6107` | `0,3405` | `0,2689` | Non |
| #6 | DummyMean *(Baseline)* | `0,5323` | `-0,0007` | `0,0000` | `0,3982` | `0,0000` | — |

3. **Validation du Plafond de Bruit (*Noise Ceiling*)** :
   - Variance d'échantillonnage des votes humains calculée à partir des histogrammes bruts : plafond théorique `R²_max = 0,8889` (tenue) et `0,8529` (sillage).
   - CatBoost v3.1 atteint **`60,88 %` (tenue)** et **`53,56 %` (sillage)** du maximum théoriquement prédictible (`Sillage Spearman = 0,6875`, `Saison Top-1 = 58,58 %`, `Top-2 = 86,89 %`, `Jour/Nuit = 82,37 %`).
4. **Explicabilité Exacte TreeSHAP** :
   - Erreur maximale d'additivité vérifiée : **`0.0`** (`base_value + sum(shap_values) == prediction`).
   - Top drivers globaux physiquement cohérents : `brand_grouped`, `mean_note_volatility`, `mean_molecular_weight`, `concentration_type`, `accord:amber`, `canon:oud`, `canon:vanilla`, `accord:citrus` (impact négatif sur la tenue).

---

### 3.3 Moteur 3 — Simulateur de Layering Oriental (`train_layering_affinity.py`, `layering_engine.py`)

En parfumerie orientale (tradition du *Attar / Huile concentrée + Eau de Parfum*), superposer deux fragrances obéit à des lois d'affinité chimique et de volatilité. Aucun dataset public étiqueté par des humains n'existant pour le layering, **nous avons refusé de fabriquer des labels synthétiques biaisés** et adopté une démarche rigoureuse en **Cold-Start V1** :

1. **Modèle Statistique Non-Supervisé (`Smoothed_NPMI` — Bouma 2009)** :
   - Entraîné sur **`41 218` parfums haute confiance** de la couche Gold (`rating_score >= 3,8` et `rating_votes >= 20`, pondérés par `log1p(votes) × quality`).
   - Pour chaque paire de notes canoniques $(a, b)$ parmi les **`55` concepts** (et les `65` accords), le modèle calcule la **Normalized Pointwise Mutual Information lissée** :
     $$\text{NPMI}(a, b) = \frac{\log_2\left(\frac{P(a, b)}{P(a)\,P(b)}\right)}{-\log_2 P(a, b)} \in [-1, +1]$$
   - Contrairement à un comptage brut ou à Jaccard qui favorisent artificiellement les notes omniprésentes (*Musc*, *Bergamote*, *Vanille*), le NPMI divise la co-occurrence observée par l'espérance sous indépendance $P(a)P(b)$, isolant les **vraies synergies olfactives** (*Bois d'Oud × Safran*, *Rhum & Cognac × Tabac*, *Encens × Myrrhe*, *Cypriol × Oud*) et les **vrais conflits** (*Caramel & Sucre × Vétiver*, *Herbes Aromatiques × Caramel*).
   - Un lissage de shrinkage (`c / (c + k)`) annule le bruit des paires trop rares (`min_pair_support = 25`), et la matrice finale est exportée en JSON pur (zéro `pickle`, zéro `scikit-learn` en prod).

2. **Benchmark Zero-Leakage de 5 Modèles (*Split-Perfume Volatility Recovery*, 55 concepts)** :
   - **Protocole anti-fuite :** Split `80/20` (`seed=42`) sur les `41 218` parfums Gold. Les 5 modèles sont entraînés exclusivement sur le jeu d'entraînement. Sur le jeu de test jamais vu (`1 500` parfums très bien notés `>= 4,1`), chaque parfum est coupé en **2 moitiés physiques** (Base de fond lourde vs Couche de tête/cœur fraîche). Chaque modèle doit retrouver la vraie moitié associée parmi `5` distracteurs aléatoires (`9 000` paires évaluées).

| Rang | Modèle (Famille Non-Supervisée) | ROC-AUC | PR-AUC | Top-1 Acc. | NDCG@5 | Latence / paire |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: |
| **#1** | **`Smoothed_NPMI`** *(Information Mutuelle — **Champion**)* | **`0,6647`** | **`0,2756`** | **`33,4 %`** | **`0,6501`** | **`1,68 µs`** |
| #2 | `Hybrid_NPMI_SVD` *(65 % NPMI + 35 % SVD)* | `0,6459` | `0,2538` | `33,6 %` | `0,6511` | `1,63 µs` |
| #3 | `TruncatedSVD_k12` *(Factorisation Matricielle, 12 dims)* | `0,6175` | `0,2337` | `32,2 %` | `0,6402` | `1,56 µs` |
| #4 | `TFIDF_Cosine` *(Vectorisation TF-IDF + Cosinus)* | `0,5546` | `0,2060` | `24,9 %` | `0,5733` | `1,65 µs` |
| #5 | `Jaccard_Cooccurrence` *(Baseline Co-occurrence)* | `0,5500` | `0,2041` | `24,4 %` | `0,5652` | `1,65 µs` |
| — | *Hasard théorique (1 positif / 6 candidats)* | *0,5000* | *0,1667* | *16,7 %* | *0,4890* | — |

3. **Pourquoi un `ROC-AUC = 0,6647` est scientifiquement crédible en production (Cold-Start V1 → HITL V2)** :
   - **Problème fondamentalement multi-solutions (*Many-to-Many*) :** En parfumerie, il n'existe pas *une seule* « bonne » couche supérieure pour une base donnée (*Vanille + Ambre* s'accorde légitimement avec Cannelle, Rose, Safran, Bergamote ou Fleur d'Oranger). Dans le benchmark *Split-Perfume*, 2 à 3 des 5 « négatifs aléatoires » sont en réalité artistiquement compatibles, plafonnant mécaniquement l'AUC bien sous `1,0` *(comme le Noise Ceiling du Moteur 2)*.
   - **Gains réels significatifs :** `+11,47 pts` de ROC-AUC face à Jaccard, **`+65,3 %` de lift PR-AUC** par rapport au hasard, et un **Top-1 exactement doublé (`33,4 %` vs `16,7 %`)** en `1,68 µs/paire`.
   - **Score d'Harmonie composite & Simulation Contrefactuelle CatBoost + TreeSHAP :** En production, `Smoothed_NPMI` ne travaille jamais seul — il représente **40 %** du score d'harmonie, complété par les **Notes Ponts** (`22 %`), l'**Architecture de Volatilité physique** (Base lourde vs Top plus frais, `20 %`) et un garde-fou **Anti-Redondance** (`18 %`, qui pénalise les doublons identiques). La formule fusionnée (`499` features pondérées selon le ratio utilisateur) est ensuite passée en **inférence contrefactuelle** dans les modèles **CatBoost v3.1 + Exact TreeSHAP** pour prédire et expliquer la tenue, le sillage et la saisonnalité du duo, avec suggestion automatique de partenaires orientaux/attars en `< 90 ms`.
   - **Trajectoire industrielle Cold-Start V1 → HITL V2 :** Cette approche sans étiquettes inventées est le standard industriel (type *Cold-Start* Spotify/Netflix). En **V2**, un bouton opt-in 👍/👎 stocké dans Supabase (RLS) collectera de vrais feedbacks humains pour entraîner un re-ranker supervisé (*Human-in-the-Loop*).

---

## 4. Guide Complet des 7 Notebooks Jupyter (`services/ml-pipeline/notebooks/`)

> Tous les **7 notebooks** suivent une trame pédagogique uniforme **0 emoji** (*Titre → Contexte & Objectifs → Hypothèses → Explications avant chaque cellule de code → Constat après chaque étape → Tableaux & graphiques matplotlib/seaborn → Conclusion & Verdict des hypothèses*), ont été **exécutés de bout en bout sans erreur**, puis vidés avant commit et validés par `ci_quality_gate.py` (`nbformat >= 4`, AST Python 100 % valide, `outputs == []`).

| # | Notebook | Cellules | Objectif & Analyses clés |
| :---: | :--- | :---: | :--- |
| **01** | [`01_eda_fragrantica.ipynb`](../services/ml-pipeline/notebooks/01_eda_fragrantica.ipynb) | 17 *(9 code)* | **Exploration & Audit Médaillon** : bilan `raw → bronze → silver → gold`, pièges de qualité identifiés, distribution des 5 familles olfactives et des 71 maisons orientales, analyse du graphe communautaire de dupes, distributions statistiques des cibles (tenue, sillage, saisonnalité) et requêtes analytiques DuckDB `:ro`. |
| **02** | [`02_dupe_similarity_experiments.ipynb`](../services/ml-pipeline/notebooks/02_dupe_similarity_experiments.ipynb) | 11 *(5 code)* | **Expérimentations Similarité (v1/v2)** : benchmark des pondérations pyramide Notes × Accords × IDF, mesure de latence d'inférence creuse CSR, recherche interactive de dupes orientaux via DuckDB + matrice creuse, et analyse qualitative d'erreurs sur les top paires communautaires. |
| **03** | [`03_catboost_performance_shap.ipynb`](../services/ml-pipeline/notebooks/03_catboost_performance_shap.ipynb) | 13 *(6 code)* | **Benchmark Multi-Modèles & TreeSHAP** : comparaison 6 familles + ablation composition seule + calcul du **Noise Ceiling**, analyse des résidus tenue/sillage, matrice de confusion saisonnalité & jour/nuit, **SHAP Beeswarm global** et **SHAP Waterfalls locaux** sur des parfums iconiques. |
| **04** | [`04_3bricks_enrichment_and_v3_benchmarks.ipynb`](../services/ml-pipeline/notebooks/04_3bricks_enrichment_and_v3_benchmarks.ipynb) | 15 *(8 code)* | **Audit 4 Briques (2026) & Champions v3.1** : gains quantitatifs des 4 briques (Kaggle + **Frankfurter API v2** + **PubChem NIH** + **HF `10ml` & `scento` CC BY 4.0**), passage de `45 → 55` concepts (`97,30 %`), `680` prix vérifiés (`33` paires économies), validation physico-chimique PubChem ($r = -0,3773$ masse molaire vs volatilité), et benchmark `499` features (`R² = 0,5412`). |
| **05** | [`05_two_stage_reranking_v4.ipynb`](../services/ml-pipeline/notebooks/05_two_stage_reranking_v4.ipynb) | 8 *(4 code)* | **Two-Stage Learning-to-Rank v4.1** : leaderboard complet sur Internal Hold-Out (`509` refs) & Zero-Touch Curated (`137` refs), audit zéro-fuite (`overlap = 0`), lift taxonomie (`P@1 = 41,61 %`, `NDCG@10 = 0,5068`), importance des 24 features et contrôles qualitatifs avant/après re-ranking. |
| **06** | [`06_layering_affinity_benchmark_and_shap.ipynb`](../services/ml-pipeline/notebooks/06_layering_affinity_benchmark_and_shap.ipynb) | 12 *(6 code)* | **Simulateur de Layering Oriental (Modèle 3 v1.1)** : matrice `Smoothed_NPMI`, benchmark Zero-Leakage de 5 modèles non-supervisés (*Split-Perfume*, `9 000` paires), heatmap des synergies & conflits, simulation contrefactuelle CatBoost + Exact TreeSHAP et synthèse Cold-Start V1 → HITL V2. |
| **07** | [`07_taxonomy_v3_pyrfume_data_audit_and_ml_arbitration.ipynb`](../services/ml-pipeline/notebooks/07_taxonomy_v3_pyrfume_data_audit_and_ml_arbitration.ipynb) | 19 *(6 code)* | **Audit Qualité Data Complet, Taxonomie v3 (`55 → 85` concepts + Pyrfume GoodScents), Contrats Gold & Arbitrage MLflow des 3 Moteurs** : `.info()`, `.describe()`, doublons, nettoyage, gardes anti-collision, couverture **`99,10 %`**, validation physique PubChem+Pyrfume (**$r = -0,4019$**, monotonie `208,6 > 167,8 > 157,1 g/mol`), `24/24` contrats, 5 sources automatisées SHA-256, arbitrage **v2 (`55`) vs v3 (`85`)** (Layering `ROC-AUC = 0,6971`, Dupes `CatBoost_PairLogit` `0,83 ms` & `Hit@20 = 70,07 %`, Saison Top-2 `87,37 %`) et parité `529` features (`max_diff = 0.00e+00`). |

---

## 5. Orchestration Reproductible (`run_ml_training.py`)

Un seul script rejoue l'intégralité du cycle ML + MLOps v4.1 (3 systèmes ML) en 7 étapes automatisées :

```bash
services/ml-pipeline/.venv/bin/python services/ml-pipeline/scripts/run_ml_training.py
# [1/6]  Gold Data Contracts (24 checks Pydantic)
# [2/6]  Stage-1 Similarity v3.1 (55 concepts)
# [3/6]  CatBoost + TreeSHAP Performance v3.1 (499 features + PubChem NIH)
# [4/6]  Stage-2 Zero-Leakage LTR Re-ranker v4.1
# [4B/6] Model 3 Oriental Layering Affinity (Smoothed_NPMI 55 concepts + 5-Model Benchmark)
# [5/6]  Freeze PSI/KS Drift Reference Baseline
# [6/6]  Sync Experiments & @champion Models -> MLflow SQLite Registry
```
