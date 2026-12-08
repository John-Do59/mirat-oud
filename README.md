# Mir'at Oud — مِرْآة العُود

> **Oriental Fragrance & Dupe Intelligence — by Mory AI Labs**

**Mir'at Oud** (*« Le Miroir du Oud »*) est une application web d'intelligence olfactive combinant Machine Learning et direction artistique inspirée de la haute parfumerie orientale et du design **Liquid Glass (iOS 26)**.

---

## Fonctionnalités clés

1. **Moteur de recherche de dupes & alternatives orientales :** Identification des meilleures alternatives orientales (Lattafa, Armaf, Maison Alhambra, Afnan, Al Haramain, Rasasi, Swiss Arabian, etc.) par similarité vectorielle pondérée sur la pyramide olfactive (Fond `50%` / Cœur `35%` / Tête `15%`) et les accords principaux.
2. **Prédicteur de performances ML + Explicabilité :** Estimation de la **tenue**, du **sillage** et de la **saisonnalité** via **CatBoost** couplé à **SHAP** pour expliquer l'impact de chaque note.
3. **Espace utilisateur Supabase :** Authentification complète, profil olfactif, garde-robe personnelle (`saved_perfumes`) et comparaisons sauvegardées (`saved_dupes`) protégées par **Row Level Security (RLS)**.
4. **Expérience visuelle Liquid Glass bilingue :** Double titrage **Mir'at Oud** / **مِرْآة العُود**, orbes lumineux adaptés à la famille olfactive, silhouettes de flacons génériques et capsules d'ingrédients détourées (aucune photo officielle sous copyright).

---

## Architecture du dépôt

```text
mirat-oud/
├── docs/
│   └── PROJECT_BRIEF.md          # Document de cadrage complet
├── ml/
│   ├── data/
│   │   ├── raw/                  # Dataset Kaggle brut (ignoré par Git)
│   │   ├── processed/            # Données nettoyées & matrices vectorielles
│   │   └── custom_releases.json  # Sorties orientales récentes ajoutées manuellement
│   ├── scripts/                  # Pipeline préparation, similarité & CatBoost/SHAP
│   └── models/                   # Artefacts entraînés (.cbm, .joblib, .npz)
├── api/
│   └── app/                      # Backend FastAPI (routes, schemas, services ML)
├── supabase/
│   └── migrations/
│       └── 001_init_schema.sql   # Tables profiles, saved_perfumes, saved_dupes + RLS
└── web/
    ├── public/                   # Silhouettes de flacons & ingrédients détourés
    └── src/                      # Frontend Next.js (App Router), Tailwind, Supabase SSR
```

---

## Configuration des variables d'environnement

### Backend (`api/.env`)
Copier `api/.env.example` vers `api/.env` :
```env
MODEL_ARTIFACTS_DIR=../ml/models
ALLOWED_ORIGINS=http://localhost:3000
```

### Frontend (`web/.env.local`)
Copier `web/.env.local.example` vers `web/.env.local` :
```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_API_URL=http://localhost:8000
```

---

## Feuille de route

- [x] **Phase 1 — Socle GitHub & Base de données :** Arborescence, documentation et migration SQL Supabase (`001_init_schema.sql`).
- [ ] **Phase 2 — Pipeline Data & Modèles ML :** Nettoyage du dataset `ledecanteur/fragrantica-perfumes`, moteur de dupes orientaux et entraînement CatBoost + SHAP.
- [ ] **Phase 3 — API FastAPI :** Endpoints `/health`, `/perfumes/search`, `/perfumes/{id}/dupes` et `/predict/performance`.
- [ ] **Phase 4 — Frontend Liquid Glass & Auth Supabase :** Interface Next.js bilingue, orbes dynamiques, capsules d'ingrédients et espace utilisateur Supabase.

---

## Documentation

Voir [docs/PROJECT_BRIEF.md](docs/PROJECT_BRIEF.md) pour la vision complète, les règles visuelles et l'architecture détaillée.
