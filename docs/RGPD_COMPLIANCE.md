# Dossier de Conformité RGPD — Mir'at Oud (مِرْآة العُود)

> **Responsable de traitement :** Mory AI Labs (Projet Mir'at Oud)  
> **Version :** 2026-12  
> **Cadre réglementaire :** Règlement (UE) 2016/679 (RGPD) & Loi Informatique et Libertés

---

## 1. Principe directeur : *Privacy by Design* & Séparation OLTP / OLAP

L'architecture de **Mir'at Oud** isole par conception les données personnelles des données analytiques & d'intelligence artificielle :

| Couche | Moteur | Données stockées | PII présentes ? |
|---|---|---|---|
| **OLTP (Espace Utilisateur)** | **PostgreSQL (Supabase, région `eu-west-3` Paris)** | Comptes (`auth.users`), profils (`public.profiles`), favoris (`public.saved_perfumes`), duels (`public.saved_dupes`) | **Oui (minimisées)** |
| **OLAP (Catalogue & ML)** | **DuckDB (`read_only=True`) + Parquet Bronze/Silver/Gold** | 140 237 fiches parfums publiques, notes, accords, prix publics normalisés | **Non — 0 % PII** |
| **Modèles IA (`ml-service`)** | **Sparse Cosine v3 + LightGBM LambdaRank v4 + CatBoost/SHAP v3** | Matrices numériques de composition olfactive et arbres de décision | **Non — 0 % PII** |

---

## 2. Registre simplifié des traitements (Article 30 RGPD)

| Traitement | Finalité | Catégories de données | Base légale (Art. 6) | Durée de conservation | Sous-traitant / Localisation |
|---|---|---|---|---|---|
| **Gestion de compte & Authentification** | Inscription, connexion sécurisée, accès au Studio Prédictif IA (`/predicteur`) et à la Garde-Robe (`/garde-robe`) | Email, hash mot de passe (bcrypt/Argon2), UUID `sub`, horodatage & version du consentement | Consentement (Art. 6.1.a) + Exécution du service (Art. 6.1.b) | Durée de vie du compte (suppression immédiate sur demande ou 3 ans d'inactivité) | Supabase Auth — UE (`eu-west-3`, Paris) |
| **Garde-Robe Olfactive & Duels** | Sauvegarde de parfums favoris, notes personnelles, comparaisons de dupes | `perfume_id`, statut collection, note personnelle 1–5, commentaire libre, `shared_notes`, `estimated_savings_eur` | Exécution du service (Art. 6.1.b) | Supprimé immédiatement en cascade (`ON DELETE CASCADE`) à la clôture du compte | Supabase Postgres — UE (`eu-west-3`, Paris) |
| **Inférence Studio Prédictif IA** | Calcul en temps réel (CatBoost + SHAP) sur formule libre (`POST /api/v1/predict/performance`) | Composition olfactive saisie (notes, accords, concentration) ; vérification du JWT Bearer sans stockage de PII | Intérêt légitime sécurité (Art. 6.1.f) + Service | Éphémère (cache Redis anonyme par hash de composition, TTL 600s, sans `user_id`) | Serveur applicatif `ml-service` |

---

## 3. Minimisation des données & Cookies

- **Accès sans compte** : la vitrine `/`, le moteur d'exploration `/explorer` et les fiches parfums `/parfum/[id]` sont accessibles sans inscription.
- **Consentement explicite (Art. 7)** : lors de la création de compte sur `/connexion`, une case à cocher **non pré-cochée** recueille l'accord explicite de l'utilisateur et enregistre `consent_accepted_at` et `consent_version` dans `public.profiles` (`supabase/migrations/003_rgpd_compliance.sql`).
- **Cookies** : seuls les cookies techniques strictement nécessaires à la session Supabase SSR sont utilisés (**exemption de bandeau cookie CNIL** — zéro cookie publicitaire, zéro analytics tiers).
- **Propriété intellectuelle** : aucune image officielle de flacon protégée par droit d'auteur n'est collectée ni stockée (`FORBIDDEN_IMAGE_COLUMNS` vérifié par tests automatisés).

---

## 4. Mesures de sécurité techniques (Article 32 RGPD)

1. **Authentification asymétrique JWT (`ES256` JWKS)** : vérification cryptographique des tokens Supabase dans `catalog-api` et `ml-service` (`POST /api/v1/predict/performance` retourne `401 Unauthorized` sans JWT valide, `403 Forbidden` pour sessions anonymes).
2. **Row Level Security (RLS) strict** : activé sur `public.profiles`, `public.saved_perfumes`, `public.saved_dupes` (`(select auth.uid()) = user_id`), privilèges `anon` entièrement révoqués (`supabase/migrations/001_init_schema.sql`).
3. **Défense en profondeur Next.js** : protection serveur dans `src/middleware.ts` et dans les Server Components `/garde-robe` et `/predicteur`.
4. **Absence de PII dans les logs** : aucun e-mail, mot de passe ou token Bearer n'est journalisé dans les logs applicatifs FastAPI.
5. **Chiffrement** : TLS en transit (HTTPS), chiffrement au repos géré par Supabase (`eu-west-3`).

---

## 5. Exercice effectif des droits utilisateurs (Articles 15 à 20 RGPD)

Tous les droits clés sont implémentés en libre-service dans `/garde-robe` → onglet **Mon Profil** et documentés sur la page publique **`/confidentialite`** :

- **Droit d'information (Art. 13)** : page `/confidentialite` accessible depuis le pied de page et le formulaire d'inscription.
- **Droit de rectification (Art. 16)** : modification libre du nom affiché, du pseudo et de la famille olfactive.
- **Droit d'accès & portabilité (Art. 15 & 20)** : bouton **« Exporter mes données (JSON) »** téléchargeant l'intégralité des tables `profiles`, `saved_perfumes` et `saved_dupes` au format JSON structuré.
- **Droit à l'effacement / oubli (Art. 17)** : bouton **« Supprimer mon compte »** avec confirmation explicite (`SUPPRIMER`), appelant la RPC PostgreSQL sécurisée `public.delete_my_account()` (`SECURITY DEFINER`, `GRANT EXECUTE TO authenticated` uniquement) qui supprime `auth.users` et déclenche le `ON DELETE CASCADE` immédiat sur toutes les tables utilisateur.
