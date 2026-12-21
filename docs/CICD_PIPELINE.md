# Pipeline CI/CD GitHub Actions — Mir'at Oud (مِرْآة العُود)

Ce document décrit l'intégration et la livraison continues (CI/CD) de **Mir'at Oud** (RNCP 37827 — Blocs 4 & 5).

---

## 1. Architecture des workflows

| Workflow | Fichier | Déclencheurs | Objectif |
| :--- | :--- | :--- | :--- |
| **CI Qualité, Sécurité & E2E** | `.github/workflows/ci.yml` | `push` & `pull_request` vers `develop` / `main` | Tests unitaires (`pytest --cov` avec seuil plancher `--cov-fail-under`), `pip-audit`, `npm audit --audit-level=critical`, garde-fou ML/RGPD, build Next.js, **Playwright E2E (Desktop + Mobile)**, validation Docker & monitoring (skip Green IT sur PRs 100 % docs) |
| **Rafraîchissement Data & ML (C13)** | `.github/workflows/data-refresh.yml` | **Double cron** : hebdomadaire (`0 4 * * 1`, 4 sources externes sans clé) + mensuel (`0 3 1 * *`, Médaillon complet + Drift + retrain) + `workflow_dispatch` | Ré-ingestion automatisée (`ingest_sources.py`), backup/rollback DuckDB, 24 contrats, PSI/KS drift, ré-entraînement conditionnel et **ouverture automatique de PR de livraison** (`peter-evans/create-pull-request`) |
| **CD Release, Trivy & SSH Deploy** | `.github/workflows/cd-release.yml` | `push` sur `main`, tags `v*.*.*`, `workflow_dispatch` | Validation des variables `NEXT_PUBLIC_*` → **scan bloquant Trivy (CVE `CRITICAL`)** → publication **GHCR** (`sha-*`, semver, `latest`) → **déploiement SSH VPS avec smoke test `/health`** |
| **Mises à jour sécurité** | `.github/dependabot.yml` | Hebdomadaire | Veille CVE automatique sur `pip` (`catalog-api`, `ml-service`, `ml-pipeline`), `npm` (`web`), `docker` (4 Dockerfiles) et `github-actions` |

> **Protection des branches GitHub (`develop` & `main`) :** Branch Protection Rules actives exigeant les **6 checks CI au vert** (`ML Pipeline`, `catalog-api`, `ml-service`, `Web Frontend`, `E2E Playwright`, `Docker & Infra`) et interdisant le `force-push` et la suppression de branche.

---

## 2. Détail des 4 jobs CI (`.github/workflows/ci.yml`)

```mermaid
flowchart LR
    A["ml-pipeline-and-quality-gate\n(ruff + ci_quality_gate.py + pytest)"] --> D["docker-and-infra\n(compose config + monitoring YAML/JSON\n+ Docker Buildx 3 images)"]
    B["backend-microservices\n(matrix: catalog-api & ml-service\nruff + pytest JWT/metrics/schemas)"] --> D
    C["web-frontend\n(npm ci + tsc --noEmit + next build)"] --> D
```

### Séparation tests CI (sans binaires lourds) vs tests locaux (avec artefacts ML)
Les fichiers lourds (`mirat_oud.duckdb`, `*.cbm`, `*.joblib`, `*.npz`) sont volontairement exclus de Git (`.gitignore`) pour garder le dépôt léger et propre :
- **Sur GitHub Actions (runners éphémères)** : chaque service exécute des tests unitaires 100 % autonomes (JWT HS256/ES256, Prometheus `/metrics`, PSI/KS drift synthétique, contrats de données sur DuckDB temporaire, taxonomie canonique, garde-fous prix e-commerce, hygiène zéro-fuite du re-ranker) **plus** `ci_quality_gate.py`.
- **En local / runner ML dédié** : `python services/ml-pipeline/scripts/ci_quality_gate.py --with-artifacts` active en plus les **ML Quality Gates** sur les artefacts entraînés (**15/15 PASS**) :
  - `data_contracts.py` = `PASS` (**24/24 contrats Gold**)
  - Zéro fuite de données (`overlap_train_vs_external == 0`, `uses_community_votes_as_features == False`)
  - Reranker v4.1 : `Curated P@1 >= 0.35`, `HitRate@10 >= 0.65`, `NDCG@10 >= 0.45`, latence Stage-2 `<= 20 ms`
  - CatBoost v3.1 : `Longevity R² >= 0.50`, `Sillage R² >= 0.42`, additivité exacte TreeSHAP `<= 1e-6`

### Garde-fou gouvernance (`ci_quality_gate.py`)
1. **Intégrité des référentiels** : `notes_taxonomy.json` (`55` concepts, couleurs hex, volatilité `[0,1]`), `pubchem_note_molecules.json` (`55` molécules NIH), `oriental_dupes_ground_truth.csv` (`180` paires uniques), `fx_rates.json` (BCE Frankfurter v2).
2. **Hygiène Notebooks** : vérifie que les **6 notebooks Jupyter (0 emoji)** ont un format `nbformat >= 4`, **aucune sortie résiduelle** (`outputs == []`), et une syntaxe Python AST valide.
3. **Conformité Supabase & RGPD** : présence des 4 migrations SQL (`001`..`004`), `supabase/procedures/rgpd_retention_audit.sql`, `ENABLE ROW LEVEL SECURITY`, RPC `delete_my_account()` et `ON DELETE CASCADE`.
4. **Sécurité anti-fuite de secrets** : scan statique bloquant tout jeton Supabase (`sbp_`, `sb_secret_`), JWT en dur ou clé privée PEM dans `services/`, `infra/` et `supabase/`.

---

## 3. Vérification locale complète (avant PR)

```bash
# 1. Garde-fou qualité complet (incluant artefacts ML locaux)
services/ml-pipeline/.venv/bin/python services/ml-pipeline/scripts/ci_quality_gate.py --with-artifacts

# 2. Suites de tests Python
services/ml-pipeline/.venv/bin/pytest services/ml-pipeline/tests -v
.venv/bin/pytest services/catalog-api/tests -v
.venv/bin/pytest services/ml-service/tests -v

# 3. Frontend TypeScript + build standalone
npm --prefix services/web run typecheck && npm --prefix services/web run build

# 4. Validation Docker Compose (profils default + monitoring + ml)
docker compose config --quiet && docker compose --profile monitoring config --quiet && docker compose --profile ml config --quiet
```
