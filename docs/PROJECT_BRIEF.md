# Brief Projet — Mir'at Oud (مِرْآة العُود)

> **Oriental Fragrance & Dupe Intelligence — by Mory AI Labs**
> **Dépôt GitHub :** `mirat-oud`

---

## 1. Identité & Vision du Projet

**Mir'at Oud** (**مِرْآة العُود**, littéralement *« Le Miroir du Oud »*) est une application web d'intelligence olfactive conçue sous l'égide de **Mory AI Labs**. Elle combine la précision du Machine Learning avec une direction artistique inspirée de la haute parfumerie orientale et du design **Liquid Glass (iOS 26)**.

### Objectifs principaux
1. **Moteur de recherche de dupes & alternatives orientales :** Identifier les meilleures alternatives orientales (Lattafa, Armaf, Maison Alhambra, Afnan, Al Haramain, Rasasi, Swiss Arabian, etc.) à partir d'un parfum de référence, via une similarité vectorielle pondérée par la pyramide olfactive (Tête / Cœur / Fond) et les accords principaux.
2. **Prédicteur de performances par Machine Learning :** Estimer la **tenue (longévité)**, le **sillage** et la **saisonnalité idéale** d'un parfum grâce à un modèle supervisé **CatBoost** couplé à une explicabilité **SHAP** (mise en avant des notes et accords qui influencent le score).
3. **Espace utilisateur complet avec Supabase :** Permettre la création de compte, la connexion/déconnexion, la gestion de profil, la sauvegarde de parfums favoris, l'enregistrement de comparaisons de dupes et le suivi de ses préférences olfactives.
4. **Expérience visuelle « Liquid Glass » bilingue :** Intégrer le double titrage **Mir'at Oud** + **مِرْآة العُود** dans le frontend, accompagné d'illustrations d'ingrédients détourées sur fond transparent et d'ambiances lumineuses dynamiques.

---

## 2. Direction Artistique, Typographie & Règles Visuelles

### Identité visuelle dans le Frontend
* **Double affichage du titre (Header & Hero) :**
  * Titre principal latin : **Mir'at Oud** (typographie géométrique moderne, fine et lumineuse, ex. *Plus Jakarta Sans* ou *SF Pro Display*).
  * Calligraphie / Titre arabe associé : **مِرْآة العُود** (typographie arabe élégante et lisible, ex. *Amiri*, *Noto Naskh Arabic* ou *Cairo*, affichée en signature dorée/ambrée subtile à côté ou juste au-dessus du titre latin, avec attribut `dir="rtl"` et `lang="ar"`).
  * Sous-titre : *Oriental Fragrance & Dupe Intelligence — by Mory AI Labs*.
* **Style Liquid Glass (Mode sombre par défaut) :**
  * **Arrière-plan de base :** Ardoise profonde (`#0A0C12`) à bleu-nuit (`#0D101B`).
  * **Surfaces vitrées :** Translucidité douce (`rgba(255, 255, 255, 0.08)` à `0.14`) avec flou d'arrière-plan (`backdrop-filter: blur(28px) saturate(160%)`) et bordures lumineuses fines (`rgba(255, 255, 255, 0.22)`).
  * **Orbes lumineux dynamiques :** L'éclairage d'arrière-plan s'adapte à la famille olfactive dominante du parfum consulté :
    * *Ambré / Oriental / Oud / Vanille :* Ambre chaud, cognac, or ambré (`#D97706`, `#FBBF24`).
    * *Boisé / Épicé / Cèdre :* Terracotta, cuivre, brun fumé (`#9A3412`, `#F59E0B`).
    * *Floral / Rose / Iris / Poudré :* Rose poudré, lilas, lavande (`#BE185D`, `#C084FC`).
    * *Frais / Hespéridé / Aquatique :* Bleu glacier, cyan lumineux (`#0284C7`, `#38BDF8`).
    * *Gourmand / Tonka / Café / Cacao :* Caramel brûlé, chocolat noir (`#7C2D12`, `#FDBA74`).

### Règles strictes sur les visuels et la propriété intellectuelle
* **Interdiction absolue des photos officielles de flacons protégées par le droit d'auteur** (aucun scraping ni affichage d'images commerciales de marques ou de plateformes tierces).
* **Flacons :** Utilisation exclusive de **silhouettes de flacons génériques et stylisées** créées sur mesure (rendus verre/3D neutres reflétant la couleur du jus et l'ambiance olfactive).
* **Ingrédients détourés :** Utilisation d'images libres de droits (ou générées) **détourées sur fond transparent** (`.webp` / `.png` avec canal alpha, redimensionnées en `96x96` ou `128x128` px) présentées dans des capsules en verre dépoli.

---

## 3. Architecture Technique & Stack

### Données & Machine Learning (`ml/`)
* **Dataset unique de référence :** Kaggle `ledecanteur/fragrantica-perfumes` (~140 000 parfums incluant pyramide olfactive, poids votés par note, accords principaux, votes de tenue, sillage et saisonnalité).
* **Extension nouveautés :** Fichier léger `ml/data/custom_releases.json` pour intégrer manuellement les sorties orientales très récentes absentes du dataset.
* **Modèle 1 — Moteur de similarité / Dupes :**
  * Pondération structurelle des notes (ex. Fond `50%`, Cœur `35%`, Tête `15%`) combinée aux votes communautaires et aux accords dominants.
  * Vectorisation TF-IDF / matrice creuse pondérée + **Cosine Similarity / k-NN** filtrée sur le catalogue des maisons orientales.
* **Modèle 2 — Prédiction des performances :**
  * Entraînement d'un modèle **CatBoost** sur les vecteurs de notes/accords pour prédire la tenue, le sillage et le profil saisonnier.
  * Intégration de **SHAP** pour expliquer à l'utilisateur quelles notes portent la tenue ou le sillage d'un parfum.
* **Bibliothèques Python :** `pandas`, `numpy`, `scikit-learn`, `catboost`, `shap`, `joblib`.

### Backend API (`api/`)
* **Framework :** **FastAPI** (`uvicorn`, `pydantic`).
* **Endpoints principaux :**
  * `GET /health` : Vérification de l'état de l'API et des modèles chargés.
  * `GET /perfumes/search?q=...` : Recherche rapide par nom ou maison.
  * `GET /perfumes/{id}/dupes` : Retourne les meilleures alternatives orientales avec score de similarité et notes en commun.
  * `POST /predict/performance` : Prédit tenue, sillage, saisonnalité et retourne les facteurs clés SHAP.

### Authentification & Base de données (`supabase/`)
* **Supabase Auth :**
  * Inscription par email / mot de passe (`signUp`), connexion (`signInWithPassword`), déconnexion (`signOut`), récupération de mot de passe et gestion de session côté client/serveur.
* **Supabase Postgres + Row Level Security (RLS) :**
  * `profiles` : Informations publiques/privées du profil (pseudo, préférences olfactives, famille favorite, avatar).
  * `saved_perfumes` : Parfums mis en favoris ou ajoutés à la collection personnelle (« Ma Garde-Robe Olfactive »).
  * `saved_dupes` : Comparaisons parfum de référence ↔ dupe oriental sauvegardées par l'utilisateur avec notes personnelles.
  * Politiques **RLS strictes** garantissant que chaque utilisateur ne peut lire et modifier que ses propres données (`auth.uid() = user_id`).

### Frontend (`web/`)
* **Framework :** **Next.js (App Router)** + **TypeScript** + **Tailwind CSS**.
* **UI & Animations :** Framer Motion (transitions fluides des cartes verre et des orbes lumineux), police arabe Google Fonts (`Amiri` / `Noto Naskh Arabic`) couplée à `Plus Jakarta Sans`.
* **Intégration Supabase :** `@supabase/supabase-js` et `@supabase/ssr`.

---

## 4. Structure du Dépôt GitHub (`mirat-oud`)

```text
mirat-oud/
├── .gitignore
├── README.md
├── LICENSE
├── docs/
│   └── PROJECT_BRIEF.md          # Ce document de cadrage
├── ml/
│   ├── data/
│   │   ├── raw/                  # Dataset Kaggle brut (ignoré par Git)
│   │   ├── processed/            # Données nettoyées et matrices vectorielles
│   │   └── custom_releases.json  # Ajouts manuels de sorties orientales récentes
│   ├── scripts/
│   │   ├── prepare_data.py       # Nettoyage, normalisation des notes et poids
│   │   ├── train_similarity.py   # Construction de l'index de similarité / dupes
│   │   └── train_performance.py  # Entraînement CatBoost + export SHAP
│   └── models/                   # Artefacts entraînés (.cbm, .joblib, .npz — ignorés si lourds)
├── api/
│   ├── app/
│   │   ├── main.py               # Point d'entrée FastAPI et configuration CORS
│   │   ├── schemas.py            # Modèles Pydantic (requêtes/réponses)
│   │   ├── routes/               # Endpoints /search, /dupes, /predict
│   │   └── services/             # Chargement des modèles ML et logique métier
│   └── requirements.txt
├── supabase/
│   └── migrations/
│       └── 001_init_schema.sql   # Tables profiles, saved_perfumes, saved_dupes + RLS
└── web/
    ├── package.json
    ├── next.config.ts
    ├── public/
    │   ├── ingredients/          # Illustrations d'ingrédients détourées (.webp)
    │   └── bottles/              # Silhouettes génériques de flacons (.svg / .webp)
    └── src/
        ├── app/                  # Pages Next.js (Accueil, Exploration, Fiche Parfum, Auth, Profil)
        ├── lib/
        │   └── supabase/         # Clients Supabase (client.ts, server.ts, middleware.ts)
        └── components/
            ├── branding/         # Logo & Titre bilingue "Mir'at Oud | مِرْآة العُود"
            ├── glass/            # Composants Liquid Glass (GlassCard, AmbientOrbs, NoteCapsule)
            └── auth/             # Formulaires Login, Register et menu utilisateur
```

---

## 5. Création et Initialisation du Dépôt GitHub

### Étape 1 — Créer le dépôt sur GitHub
1. Sur GitHub, cliquer sur **New repository**.
2. Renseigner :
   * **Repository name :** `mirat-oud`
   * **Description :** `Mir'at Oud (مِرْآة العُود) — Oriental Fragrance & Dupe Intelligence by Mory AI Labs`
   * **Visibilité :** `Public` ou `Private` selon ta préférence.
   * Laisser décochés `Add a README file` et `.gitignore` pour pousser directement la structure locale propre.

### Étape 2 — Initialiser l'arborescence et pousser le premier commit
```bash
mkdir mirat-oud && cd mirat-oud
git init -b main

# Création des dossiers du projet
mkdir -p docs ml/data/raw ml/data/processed ml/scripts ml/models
mkdir -p api/app/routes api/app/services
mkdir -p supabase/migrations
mkdir -p web/public/ingredients web/public/bottles
mkdir -p web/src/app web/src/lib/supabase web/src/components/branding web/src/components/glass web/src/components/auth

# Premier commit et liaison au dépôt distant
git add .
git commit -m "chore: initialize mirat-oud repository structure and project brief"
git remote add origin https://github.com/<TON_USERNAME>/mirat-oud.git
git push -u origin main
```

### Étape 3 — Variables d'environnement à configurer
* **`web/.env.local`** :
  * `NEXT_PUBLIC_SUPABASE_URL`
  * `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  * `NEXT_PUBLIC_API_URL=http://localhost:8000`
* **`api/.env`** :
  * `MODEL_ARTIFACTS_DIR=../ml/models`
  * `ALLOWED_ORIGINS=http://localhost:3000`

---

## 6. Feuille de Route de Développement

1. **Phase 1 — Socle GitHub & Base de données :**
   * Générer `.gitignore`, `README.md` et le script SQL Supabase (`001_init_schema.sql`).
2. **Phase 2 — Pipeline Data & Modèles ML :**
   * Nettoyer le dataset `ledecanteur/fragrantica-perfumes`, construire le moteur de dupes orientaux et entraîner CatBoost + SHAP.
3. **Phase 3 — API FastAPI :**
   * Exposer les endpoints de recherche, de recommandation de dupes et de prédiction de performances.
4. **Phase 4 — Frontend Liquid Glass & Auth Supabase :**
   * Développer l'interface Next.js avec l'en-tête bilingue **Mir'at Oud / مِرْآة العُود**, les orbes olfactifs dynamiques, les capsules d'ingrédients détourées et l'espace compte utilisateur Supabase.
