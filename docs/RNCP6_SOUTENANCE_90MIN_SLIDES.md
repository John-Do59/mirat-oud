# Conducteur de Soutenance (90 min) & Plan des Slides — RNCP Niveau 6 (`RNCP37827`)
## Projet : **Mir'at Oud (مِرْآة العُود)** — *Oriental Fragrance & Dupe Intelligence*

---

## 1. Chronométrage stratégique des 90 minutes

| Phase | Durée | Timing | Objectif Jury |
| :--- | :---: | :---: | :--- |
| **1. Présentation structurée (Slides 1 → 28)** | **33 min** | `00:00 – 33:00` | Démontrer la maîtrise des 3 blocs (`C1`–`C21`) avec chiffres réels et choix d'architecture défendus. |
| **2. Démo Live scénarisée (Slides 29 → 30)** | **10 min** | `33:00 – 43:00` | Prouver que le produit tourne de bout en bout (UX, IA v4, JWT, RGPD, `/metrics`, CI/CD). |
| **3. Bilan, Dette technique & Perspectives (Slides 31 → 32)** | **2 min** | `43:00 – 45:00` | Montrer sa maturité d'ingénieur et ouvrir intelligemment vers l'échange. |
| **4. Entretien & Questions-Réponses Jury** | **45 min** | `45:00 – 90:00` | Approfondir architecture (DuckDB/Supabase), ML (zéro-fuite, SHAP), RGPD, MLOps et incidents. |

> **Règle d'or orale :** Ne jamais lire ses slides. 1 slide = 1 idée clé + 1 schéma ou 1 tableau chiffré max (`~1 min / slide`). Garder un **Plan B vidéo/captures** prêt dans un dossier local au cas où le Wi-Fi de la salle coupe pendant la démo Supabase !

---

## 2. Plan détaillé des 32 Slides

### Acte I — Une histoire humaine, un vrai problème & le cadrage (`Slides 1–5`, ~5 min)
1. **Slide 1 — Couverture** : Logo médaillon doré **Mir'at Oud (مِرْآة العُود)**, *Oriental Fragrance & Dupe Intelligence (by Mory AI Labs)*, RNCP37827 Niveau 6, Nom & Date.
2. **Slide 2 — Le déclic & la problématique** `[C14]` : **Problématique directrice :** *« Comment aider chacun à choisir, comprendre et associer un parfum oriental sans pouvoir le sentir — sans se faire piéger par le marketing, grâce à une IA qui explique vraiment ses choix ? »* — Face aux parfums de niche à `250–400 €`, les maisons orientales (`30–60 €`) explosent, mais l'acheteur en ligne se heurte à **3 vraies galères** : (1) des avis « dupes à 99 % » biaisés sur TikTok, (2) l'achat à l'aveugle (*blind buy*) sans connaître la tenue ni la saison, (3) l'envie d'associer deux parfums (*layering* attar + EDP) sans guide fiable.
3. **Slide 3 — Mir'at Oud : 3 questions simples → 3 réponses IA claires** `[C14]` : **Mir'at Oud** (*le Miroir du Oud*), c'est le conseiller olfactif honnête avant d'acheter : (1) *« Quel parfum oriental ressemble vraiment à celui dont je rêve ? »* (Moteur Dupe v4.1), (2) *« Va-t-il tenir sur moi et quand le porter ? »* (Prédicteur Tenue/Sillage/Saison + TreeSHAP FR), (3) *« Ces deux parfums vont-ils bien ensemble ? »* (Simulateur de Layering Oriental) — le tout relié à une Garde-Robe RLS et l'arbitrage **Option 2** (catalogue public / Studio & Garde-Robe protégés JWT).
4. **Slide 4 — Veille technique, scientifique & réglementaire (`1h30/sem`)** `[C6]` : Organisation (RSS/Feedly, grille de fiabilité des sources, synthèses accessibles), DuckDB vs Postgres, Two-Stage LTR, CatBoost+SHAP, PubChem NIH, RGPD/AI Act, Propriété Intellectuelle (0 photo scrappée), Dependabot.
5. **Slide 5 — Pilotage Agile, Budget/Planning & GitFlow** `[C1, C16]` : Rituels agiles, tableau Kanban, budget maîtrisé (stack open-source CPU + Free Tier UE), frise des **56 PRs mergées (`#1` → `#56`)**, workflow `feature/* → develop → main`.

### Acte II — Architecture, Data Engineering & RGPD (`Slides 6–12`, ~8 min)
6. **Slide 6 — Architecture globale multiservices & Green IT** `[C15]` : Schéma d'architecture complet (Nginx → Next.js + `catalog-api` + `ml-service` + Redis + DuckDB `:ro` + Supabase + Prometheus/Grafana) + conclusion PoC & sobriété CPU (0 GPU).
7. **Slide 7 — Choix clé : Hybride OLTP (Supabase) vs OLAP (DuckDB)** `[C4, C15]` : Tableau comparatif + stratégie de migrations (**SQL DDL incrémentales `001..004`** vs ***Atomic Rebuild-and-Swap*** sur `138,42 Mo`, `8` tables, `9` index, `4` vues).
8. **Slide 8 — Pipeline Médaillon « 4 Briques Multi-Sources 2026 »** `[C1, C3]` : Flux `Raw (SHA-256) → Bronze → Silver → Gold` combinant **4 natures techniques** (Kaggle × 3 + **APIs REST** Frankfurter v2 BCE & PubChem NIH + **Hugging Face Open Data `CC BY 4.0`** `10ml` & `scento` + référentiels Git) : `140 237` parfums, `55` concepts (`97,30 %`), `680` prix vérifiés (`33` paires économies), `55` molécules PubChem, `160` maisons Scento.
9. **Slide 9 — Contrats de données Gold (`data_contracts.py`)** `[C2, C3, C4]` : Les **24 assertions Pydantic** automatisées (**24/24 PASS**), 0 PII et 0 image tierce dans DuckDB.
10. **Slide 10 — API Catalogue (`catalog-api`) & Recherche tolérante** `[C2, C5]` : Endpoints REST FastAPI (dont `/api/v1/notes/molecules` PubChem & `/api/v1/houses/metadata` Scento), requêtes SQL 100 % paramétrées, normalisation + abréviations (`YSL`, `PdM`, `MFK`), cache Redis, **`21/21` tests (`86 %` couverture)**.
11. **Slide 11 — Sécurité & Authentification (OWASP API Top 10)** `[C5, C9, C15, C17]` : JWT asymétrique ES256/JWKS, RLS strict Supabase, Nginx rate limiting (`429`), CORS strict, ports `127.0.0.1`, guard Open Redirect `/\`.
12. **Slide 12 — Conformité RGPD by Design & Procédures de Tri** `[C4]` : Hébergement `eu-west-3`, consentement Art. 7, `/confidentialite` Art. 13, Export JSON Art. 20, `delete_my_account()` + `ON DELETE CASCADE` Art. 17, et **5 procédures SQL périodiques de tri/purge** (`rgpd_retention_audit.sql`).

### Acte III — Intelligence Artificielle, Benchmarks & Explicabilité (`Slides 13–20`, ~10 min)
13. **Slide 13 — Benchmark Services IA Préexistants & Protocole Zéro-Fuite** `[C7, C8]` : Services étudiés & écartés (LLMs Cloud / AutoML vs CPU open-source + critère **éco-responsabilité**) + GroupSplit (`overlap = 0` sur les `137` références curatées), 0 vote communautaire en feature, nettoyage TF-IDF.
14. **Slide 14 — Moteur de Dupes Stage-1 (Retrieval CSR v3.1)** `[C7, C8]` : Grid search 12 configs, pondération hybride (`25 %` brut + `30 %` canonique `55` concepts + `45 %` accords), pyramide Fond > Cœur > Tête, `Curated NDCG@10 = 0,3336` en `< 5 ms`.
15. **Slide 15 — Moteur de Dupes Stage-2 (Learning-to-Rank v4.1)** `[C7, C8]` : Benchmark 7 modèles, Champion `LightGBM_LambdaRank_FullHybrid` (`24` features, Booster texte natif `reranker_model.txt`, `1,83 ms`).
16. **Slide 16 — Gains mesurés v3.1 → v4.1 & Preuves qualitatives** `[C7, C8]` : Graphique avant/après (**précision au 1er résultat plus que doublée : `P@1 = 20,44 % → 41,61 %` (+21,2 pts, soit `×2,04`)**, `HR@10: 57,66 % → 67,15 %`, **`NDCG@10: 0,3336 → 0,5068` (+51,9 % relatif)**, **`MRR@20 = 0,5067`**) + 5 Top-1 exacts *zero-touch* (*Aventus → CDNIM*, *Oud for Greatness → Oud for Glory*, *Althaïr → Liquid Brun*…).
17. **Slide 17 — Prédiction Tenue, Sillage & Saisonnalité : Benchmark 6 familles & PubChem NIH** `[C7, C8]` : Tableau comparatif (CatBoost v3.1 #1 sur **`499` features** dont `MW`/`XLogP`/`TPSA` PubChem, validation physique $r = -0,3773$ > LightGBM > Ridge > HistGB > RF > DummyMean).
18. **Slide 18 — Crédibilité scientifique : Analyse du Noise Ceiling** `[C7]` : Pourquoi **`R² = 0,5412`** (`Spearman = 0,7434`) en tenue capture **`60,88 %` du plafond théorique** (`R²_max = 0,889`) et `58,58 %` en saison Top-1 sur des votes humains subjectifs.
19. **Slide 19 — Explicabilité exacte TreeSHAP (Global & Local)** `[C8, C9]` : Additivité exacte (`0.0`), Top features SHAP (`mean_note_volatility`, `mean_molecular_weight`, `canon:oud`…) + restitution pédagogique traduite en français dans l'UI.
19bis. **Slide 19bis — Moteur 3 : Simulateur de Layering Oriental (`Smoothed_NPMI` v1.1 + Contrefactuel CatBoost/SHAP)** `[C7, C8, C9]` : Approche rigoureuse *Cold-Start V1* (0 label inventé) sur `41 218` parfums Gold (`55` concepts) ; benchmark Zero-Leakage de 5 modèles non-supervisés (*Split-Perfume*, `9 000` paires) → **`Smoothed_NPMI` #1** (**`ROC-AUC = 0,6647`**, **`PR-AUC = 0,2756` (+65,3 % vs hasard)**, **`Top-1 = 33,4 %` (2,0× hasard)**, **`NDCG@5 = 0,6501`**, `1,68 µs/paire`) ; score composite + prédiction contrefactuelle CatBoost/SHAP et sauvegarde en Garde-Robe RLS.
20. **Slide 20 — API d'inférence `ml-service`, Parité & Couverture `pytest-cov`** `[C9, C12]` : Architecture découplée servant les 3 moteurs IA (0 `scikit-learn` en prod), `test_training_serving_parity.py` (`atol=1e-5` sur `499` features), **`93/93` tests pytest PASS** (`56` pipeline + `21` catalog + `16` ml-service ; **`90 %` `ml-service`**, **`86 %` `catalog-api`**) et **6 notebooks pédagogiques (0 emoji)** exécutés de bout en bout sans erreur.

### Acte IV — Un vrai produit pensé pour les gens, MLOps & Incidents (`Slides 21–28`, ~10 min)
21. **Slide 21 — UX Dual-Theme Liquid Glass, Responsive & Architecture Next.js 15** `[C10, C17]` : App Router, SSR + middleware Auth, 10 routes (`103 kB` JS partagé), `1,25 Mo` d'assets `.webp` propriétaires, 0 jargon ML, fiche enrichie (portrait maison Scento + panneau accessible **Signature Moléculaire PubChem**), accès direct **Mon Profil & RGPD** depuis la navbar et responsive mobile vérifié.
22. **Slide 22 — Conteneurisation Docker Multi-Stage optimisée** `[C19]` : 2-stage `uv` Python + 3-stage `node:22-alpine` standalone, pruning, non-root, volumes `:ro`, `HEALTHCHECK`, profils Compose (`default`, `ml`, `monitoring`).
23. **Slide 23 — Observabilité temps réel : Prometheus & Grafana** `[C11, C20]` : `/metrics` isolés sur `mirat-net`, latences P95, cache Redis, **Prediction Drift en ligne**, 4 alertes SLA, capture du dashboard 8 panneaux.
24. **Slide 24 — Détection automatisée de Data Drift (PSI + KS-Test)** `[C11]` : Seuils PSI (`<0,10` / `0,10–0,25` / `>=0,25`), test KS 2 échantillons + TVD, démonstration sur lot dérivé simulé (`--simulate-drift`).
25. **Slide 25 — Tracking & Model Registry MLflow + Orchestrateur v4** `[C13]` : 4 expériences / 36 runs SQLite, 4 modèles `@champion`, orchestrateur 6 étapes `run_ml_training.py`, playbook de ré-entraînement.
26. **Slide 26 — Pipelines CI/CD GitHub Actions & Double Cron Data** `[C18, C19]` : Schéma des 4 jobs CI (`ci.yml` avec `pytest-cov`), CD vers GHCR (`cd-release.yml`), **double cron `data-refresh.yml`** (hebdomadaire lundi 04h UTC sur les 4 sources externes + mensuel 1er du mois 03h UTC Médaillon complet + Drift + ré-entraînement conditionnel + `ingestion_audit.json`), `ci_quality_gate.py` (**15/15 PASS**).
27. **Slide 27 — Gestion d'incidents réels & Résolution à la racine (1/2)** `[C21]` : LightGBM sans `scikit-learn` → Booster natif ; bug `next/font/google` `loader.js:122` → polices préconnectées ; timeout Docker Hub Buildx → `driver: docker` ; route `/api/v1/layering/*` manquante dans `next.config.ts` → rewrite + sauvegarde Garde-Robe (PR #52).
28. **Slide 28 — Audit interne & Durcissement Sécurité (2/2)** `[C21]` : Résultats de l'audit PR #38 (rate limiting, ports `127.0.0.1`, CORS, open-redirect `/\`, parité training-serving `499` features, accessibilité Dark/Light).

### Acte V — Démo Live & Clôture (`Slides 29–32`, ~12 min)
29. **Slide 29 — Scénario de la Démo Live** *(slide de transition avant de basculer sur le navigateur + terminal)*.
30. **Slide 30 — Synthèse de ce qui a été démontré en direct** *(support de secours si incident réseau)*.
31. **Slide 31 — Bilan critique, Dette technique & Modèle Économique V2** : Découpage composants React, tests E2E Playwright, package `mirat-common`, boucle HITL 👍/👎, et **2 leviers de monétisation durables** : **Affiliation transparente** (comparateur prix retail) + **Widget SaaS B2B en marque blanche** pour boutiques de parfumerie orientale.
32. **Slide 32 — Matrice 21/21 Compétences RNCP37827 & Remerciements** : Tableau synthétique visuel des 3 blocs validés à 100 % → *"Merci, je suis à votre disposition pour vos questions."*

---

## 3. Scénario de la Démo Live (10 minutes chrono)

1. **`00:00 – 01:30` — Accueil & Explorateur (`http://localhost:3000`)** :
   - Montrer la landing Liquid Glass, la navbar, puis taper `"YSL La Nuit"` ou `"Aventus"` dans la recherche → montrer l'autocomplétion instantanée (abréviation `YSL` résolue côté `catalog-api`).
2. **`01:30 – 03:30` — Fiche Parfum & Moteur Dupe IA v4 (`/parfum/53641` Initio Oud for Greatness ou `/parfum/9828` Creed Aventus)** :
   - Montrer le **Champion Dupe** mis en avant (*Lattafa Oud for Glory* / *Armaf Club de Nuit Intense Man*), le filtre par concentration (`Eau de Parfum` / `Extrait`), la pyramide olfactive visuelle (`.webp`), l'économie estimée si prix vérifié, et le panneau SHAP.
3. **`03:30 – 05:30` — Sécurité JWT, Studio Prédicteur IA & Simulateur de Layering (`/predicteur`)** :
   - En navigation privée (déconnecté) : tenter `/predicteur` → redirection automatique vers `/connexion?next=/predicteur` (middleware SSR).
   - Se connecter → composer une formule *Extrait Oud / Ambre / Vanille* → prédire en direct → montrer la bascule des drivers TreeSHAP.
   - Basculer sur l'onglet **Simulateur de Layering Oriental** (`45s`) → tester *Lattafa Khamrah × Creed Aventus* (`74,6/100` *Synergie Équilibrée*, ordre d'application physique + TreeSHAP contrefactuel) puis cliquer sur une suggestion automatique d'huile/attar oriental.
4. **`05:30 – 07:00` — Garde-Robe RLS & RGPD (`/garde-robe` + `/confidentialite`)** :
   - Ajouter un parfum en favori → prouver la persistance Supabase RLS → cliquer **« Exporter mes données (JSON) »** (Art. 20) et montrer la zone de suppression sécurisée `SUPPRIMER` (Art. 17, sans supprimer le compte de démo !).
5. **`07:00 – 10:00` — Coulisses MLOps & CI/CD (Terminal + GitHub)** :
   - Ouvrir `http://127.0.0.1:8002/metrics` → montrer les métriques Prometheus incrémentées par la démo live !
   - Lancer `python services/ml-pipeline/scripts/ci_quality_gate.py --with-artifacts` (**15/15 PASS** en 2 sec) + `detect_drift.py --check --simulate-drift` (alerte `DRIFT_DETECTED` live).
   - Ouvrir GitHub Actions → montrer les 4 jobs CI au vert avec `pytest-cov` (`93/93` tests).

---

## 4. Top 20 Questions Pièges du Jury & Réponses Prêtes à l'Oral

1. **« Pourquoi utiliser DuckDB au lieu de tout mettre dans PostgreSQL/Supabase ? »**
   > *Réponse :* Deux profils de charge opposés. Supabase Postgres gère l'**OLTP** (utilisateurs, écritures concurrentes, Auth JWT, RLS, RGPD). DuckDB gère l'**OLAP** (lecture analytique en colonnes sur `140 237` lignes, `138,42 Mo` monté en `:ro`, intégration native Parquet Médaillon, < 15 ms, zéro surcoût réseau/cloud). C'est le pattern moderne de séparation OLTP/OLAP utilisé en production.
2. **« Comment gérez-vous les migrations de schéma dans DuckDB ? »**
   > *Réponse :* On ne fait pas de `ALTER TABLE` incrémental sur un entrepôt OLAP dérivé. On applique le pattern **Atomic Rebuild-and-Swap** : le pipeline Médaillon reconstruit un fichier temporaire depuis les Parquets Gold, exécute les **24 Data Contracts**, puis remplace le fichier de manière atomique (`os.replace`). Les migrations SQL DDL classiques (`001..004.sql`) sont réservées à Supabase où vivent les données utilisateurs.
3. **« Un `R² = 0,54` en tenue, n'est-ce pas un peu faible pour la production ? »**
   > *Réponse :* Sur des votes communautaires subjectifs (écart-type intra-parfum `0,95` sur 5), le bruit humain impose un **Noise Ceiling** mathématique de `R²_max = 0,889`. Notre CatBoost v3.1 capture **`60,88 %` de la variance théoriquement prédictible** (corrélation de rang Spearman `0,7434`, erreur MAE `0,27` sur une échelle de 5) à partir de la seule composition olfactive et de la chimie PubChem — c'est l'état de l'art sur données crowdsourcées.
4. **« Comment prouvez-vous qu'il n'y a aucun Data Leakage dans votre Re-ranker v4 ? »**
   > *Réponse :* Trois garanties vérifiées par test automatisé (`test_reranker.py`) : (1) GroupSplit par parfum de référence (`overlap = 0` entre train/val/test interne) ; (2) les `137` références du benchmark curaté oriental sont **100 % exclues** de l'entraînement et de la validation (*zero-touch*) ; (3) aucune statistique de votes communautaires n'entre en feature et les descriptions TF-IDF sont purgées des noms de marque, parfum, année et parfumeur.
5. **« Pourquoi CatBoost en régression et LightGBM en Re-ranking ? »**
   > *Réponse :* Par benchmark empirique ! En régression tabulaire (tenue/sillage), CatBoost finit #1 sur 6 familles grâce à ses *Oblivious Trees* régularisants sur les catégorielles (`brand_grouped`, `concentration_type`) et son **TreeSHAP exact natif** (`additivity = 0.0`). En Learning-to-Rank, LightGBM LambdaRank surpasse CatBoost PairLogit (`NDCG@10: 0,5068`, précision `P@1` plus que doublée de `20,44 %` à `41,61 %`, entraînement rapide) et s'exporte en Booster texte natif `reranker_model.txt` (`1,83 ms`, zéro `scikit-learn`, zéro pickle).
6. **« Pourquoi un modèle Two-Stage plutôt que tout passer dans LightGBM ? »**
   > *Réponse :* Scorer 7 743 candidats orientaux × 24 features par requête serait 100× trop lent. Le Stage-1 sparse CSR (`all_mat @ ori_mat.T`) filtre les 7 743 candidats en Top-60 en < 3 ms (rappel `69,34 %`), puis le Stage-2 LightGBM ne re-classe que 60 paires en `1,83 ms` — architecture standard des moteurs de recherche industriels.
7. **« Comment expliquez-vous vos prédictions à un utilisateur non technique ? »**
   > *Réponse :* Via **exact TreeSHAP** calculé nativement par CatBoost (`additivity = 0.0`), mappé en libellés français lisibles (*« Bois d'Oud +0,18 »*, *« Accord Agrumes −0,09 »*) et jamais avec du jargon technique (aucun terme *CatBoost*, *RMSE* ou *SHAP value* affiché tel quel au grand public).
8. **« Comment garantissez-vous la conformité RGPD concrètement ? »**
   > *Réponse :* Hébergement UE (`eu-west-3` Paris), séparation stricte (0 PII dans DuckDB vérifiée en CI), consentement explicite horodaté (Art. 7), page `/confidentialite` (Art. 13), export JSON self-service (Art. 20), suppression définitive via RPC `delete_my_account()` + `ON DELETE CASCADE` (Art. 17), et RLS empêchant tout utilisateur de lire les données d'un autre.
9. **« Pourquoi avez-vous laissé `/explorer` et `/parfum/[id]` publics alors que `/predicteur` est protégé ? »**
   > *Réponse :* Arbitrage produit **Option 2** : la consultation du catalogue et des dupes est publique pour l'acquisition/SEO et repose sur des données publiques pré-calculées/cachées (avec rate limiting Nginx). En revanche, `POST /api/v1/predict/performance` exécute un calcul CatBoost + TreeSHAP à la demande et `/garde-robe` manipule des données personnelles : ils exigent un JWT Supabase valide (rejet `401` sans token, `403` si anonyme).
10. **« Pourquoi vérifiez-vous les JWT via JWKS asymétrique ES256 plutôt que juste le JWT Secret HS256 ? »**
    > *Réponse :* Supabase migre vers des clés asymétriques (ES256/RS256) publiées via `/.well-known/jwks.json`. Le backend vérifie les signatures avec la clé publique en cache (`PyJWKClient`) sans jamais détenir de secret de signature symétrique, tout en gardant un fallback HS256 contrôlé pour la rétrocompatibilité et les tests.
11. **« Que se passe-t-il si les données dérivent en production ? »**
    > *Réponse :* Double filet : (1) **en ligne**, Prometheus + Grafana tracent en continu la distribution des scores prédits (Top-1 similarité, tenue, sillage) et les latences P95 ; (2) **en batch**, `detect_drift.py` calcule le **PSI + test KS + TVD** sur 14 variables. Si `PSI >= 0,25`, il renvoie `DRIFT_DETECTED` (exit code `2`) et déclenche le playbook de ré-entraînement (`run_ml_training.py`) puis comparaison Challenger vs `@champion` dans MLflow avant promotion.
12. **« Comment évitez-vous le *Training-Serving Skew* entre `ml-pipeline` et `ml-service` ? »**
    > *Réponse :* Par un test automatisé exécuté à chaque PR GitHub Actions (`test_training_serving_parity.py`) qui compare les 24 noms/ordres de features du Re-ranker et vérifie l'égalité numérique (`atol = 1e-5`) des vecteurs de features CatBoost produits par `features.py` et `feature_extractor.py`.
13. **« Pourquoi n'avez-vous pas utilisé les vraies photos des flacons Fragrantica ? »**
    > *Réponse :* Respect strict de la **Propriété Intellectuelle** (les photographies de flacons et marques déposées sont protégées). Nous avons créé 5 flacons studio `.webp` propriétaires et 15 visuels d'ingrédients détourés (`1,25 Mo` au total), et notre Data Contract bloque automatiquement toute colonne `image_url` dans DuckDB.
14. **« Pourquoi seulement 680 parfums ont un prix estimé sur 140 237 ? »**
    > *Réponse :* Choix délibéré de **zéro hallucination / zéro prix inventé**. Nous avons déjà fait progresser la couverture de `464` à **`680` parfums** (et de `6` à **`33` paires économies** dans `v_best_value_dupes`) en intégrant le jeu Open Data `10ml/perfume-dupe-prices` (`CC BY 4.0`, Oct 2026) avec taux BCE live `Frankfurter API v2`. Nos garde-fous stricts (`price_matcher.py` : volume ≥ 25 ml, filtrage contrefaçons/décants, IQR) refusent toute correspondance douteuse. En V2, l'affiliation transparente étendra la couverture sur les références phares.
15. **« Comment vos tests CI passent-ils sur GitHub Actions sans committer les 138 Mo de DuckDB ni les modèles ? »**
    > *Réponse :* Hygiène Git stricte (`.gitignore` sur les binaires lourds) + architecture de tests à deux niveaux : des tests unitaires 100 % autonomes (JWT, `/metrics`, PSI/KS synthétique, Data Contracts sur DuckDB temporaire, taxonomie, parité training-serving, `ci_quality_gate.py`) qui tournent sur chaque PR GitHub Actions, et des tests d'intégration complets + `--with-artifacts` qui tournent en local / runner ML.
16. **« Comment avez-vous optimisé la taille et la sécurité de vos images Docker ? »**
    > *Réponse :* Builds multi-stage (`uv` → `python:3.12-slim-bookworm` et 3-stage `node:22-alpine` standalone), suppression de `scikit-learn`/`shap` en inférence, pruning des dossiers `tests/`/`widget/`/`npm`/`corepack`, utilisateurs non-root, `no-new-privileges:true`, volumes `:ro`, ports internes en `127.0.0.1`, et `HEALTHCHECK` orchestrés par `service_healthy`.
17. **« Quel est l'incident technique le plus marquant que vous avez résolu ? »**
    > *Réponse :* Deux exemples complémentaires : côté ML, `LGBMRanker` plantait en production car nous avions volontairement retiré `scikit-learn` de `ml-service` → résolu en exportant un Booster texte natif `reranker_model.txt` (zéro pickle, `1,83 ms`, image plus légère). Côté CI, un bug amont de `next/font/google` (`loader.js:122`) cassait le build Next.js 15.5 → résolu par polices Google préconnectées rendant le build 100 % déterministe et hors-ligne.
18. **« Si vous aviez 3 mois de plus (v2), que feriez-vous en priorité ? »**
    > *Réponse :* (1) Découper les 4 gros composants React et ajouter une suite E2E Playwright ; (2) extraire un package Python interne `mirat-common` (`auth`, `cache`, `metrics`) ; (3) migrer les métadonnées `.joblib` vers JSON+NPZ signés SHA-256 ; (4) enrichir la couverture prix via des APIs partenaires et collecter un feedback utilisateur *thumbs up/down* (opt-in) pour ré-entraîner le Re-ranker et le Simulateur de Layering en boucle fermée (*Human-in-the-Loop*).
19. **« Un `ROC-AUC = 0,6647` sur le Simulateur de Layering, est-ce crédible en production ? Pourquoi `Smoothed_NPMI` plutôt qu'un modèle supervisé ? »**
    > *Réponse :* C'est précisément un choix de **rigueur scientifique** : aucun dataset public étiqueté par des humains n'existe pour le layering, et nous avons refusé de fabriquer des labels artificiels. Nous avons donc benchmarqué **5 modèles non-supervisés** sur un protocole *Zero-Leakage* (*Split-Perfume Volatility Recovery*, `9 000` paires, `55` concepts) : **`Smoothed_NPMI` finit #1** (`+11,47 pts` d'AUC vs Jaccard, **`+65,3 %` de lift PR-AUC** et **Top-1 exactement doublé `33,4 %` vs `16,7 %` hasard**) en `1,68 µs/paire`. En parfumerie, le problème est fondamentalement *many-to-many* (une base *Vanille + Ambre* s'accorde légitimement avec 10+ couches supérieures différentes), ce qui plafonne mécaniquement l'AUC sous `1,0`. En production, NPMI ne pèse que **40 %** du score d'harmonie (complété par les Notes Ponts, l'architecture de volatilité physique, le garde-fou anti-doublon et l'inférence contrefactuelle **CatBoost v3.1 + Exact TreeSHAP** sur `499` features). C'est le pattern industriel **Cold-Start V1 → HITL V2** : V1 démarre proprement et de manière 100 % explicable, et V2 ajoutera des votes 👍/👎 en Supabase RLS pour entraîner un re-ranker supervisé.
20. **« Pourquoi ne pas avoir utilisé un LLM Cloud (GPT-4o / Gemini) pour recommander les dupes et le layering ? »**
    > *Réponse :* Nous avons mené un **benchmark de services IA préexistants** (`C7`) intégrant latence, reproductibilité, coût, confidentialité et **éco-responsabilité (Green IT)**. Un LLM générique hallucine les pyramides olfactives des sorties orientales récentes, coûte plusieurs centimes par appel avec une latence de `1,5–4 s`, et consomme ~100× plus d'énergie GPU qu'une inférence CPU locale. Notre stack open-source auto-hébergée (`LightGBM + CatBoost + Smoothed_NPMI` sur DuckDB `:ro`) garantit une réponse déterministe et traçable en `< 20 ms`, explicable mathématiquement (`TreeSHAP = 0.0`), à coût marginal quasi nul.
