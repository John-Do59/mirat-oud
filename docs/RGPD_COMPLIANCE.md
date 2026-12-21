# Dossier de Conformité RGPD — Mir'at Oud (مِرْآة العُود)

> **Responsable de traitement :** Mory AI Labs (Projet Mir'at Oud)  
> **Version :** 2026-12  
> **Cadre réglementaire :** Règlement (UE) 2016/679 (RGPD) & Loi Informatique et Libertés

---

## 1. Principe directeur : *Privacy by Design* & Séparation OLTP / OLAP

L'architecture de **Mir'at Oud** isole par conception les données personnelles des données analytiques & d'intelligence artificielle :

| Couche | Moteur | Données stockées | PII présentes ? |
|---|---|---|---|
| **OLTP (Espace Utilisateur)** | **PostgreSQL (Supabase, région `eu-west-3` Paris)** | Comptes (`auth.users`), profils (`public.profiles`), favoris (`public.saved_perfumes`), duels (`public.saved_dupes`), prédictions & layerings sauvegardés (`public.saved_predictions`) | **Oui (minimisées)** |
| **OLAP (Catalogue & ML)** | **DuckDB (`read_only=True`) + Parquet Bronze/Silver/Gold** | 140 237 fiches parfums publiques, notes, molécules PubChem, métadonnées maisons Scento (`CC BY 4.0`), prix publics vérifiés | **Non — 0 % PII** |
| **Modèles IA (`ml-service`)** | **Sparse Cosine v3 + LightGBM LambdaRank v4 + CatBoost/SHAP v3.1 + Layering `Smoothed_NPMI`** | Matrices numériques de composition olfactive, affinités NPMI et arbres de décision | **Non — 0 % PII** |

---

## 2. Registre simplifié des traitements (Article 30 RGPD)

| Traitement | Finalité | Catégories de données | Base légale (Art. 6) | Durée de conservation | Sous-traitant / Localisation |
|---|---|---|---|---|---|
| **Gestion de compte & Authentification** | Inscription, connexion sécurisée, accès au Studio Prédictif IA (`/predicteur`) et à la Garde-Robe (`/garde-robe`) | Email, hash mot de passe (bcrypt/Argon2), UUID `sub`, horodatage & version du consentement | Consentement (Art. 6.1.a) + Exécution du service (Art. 6.1.b) | Durée de vie du compte (suppression immédiate sur demande ou 3 ans d'inactivité) | Supabase Auth — UE (`eu-west-3`, Paris) |
| **Garde-Robe, Duels & Prédictions IA** | Sauvegarde de parfums favoris, notes personnelles, comparaisons de dupes, simulations Studio IA & Layering | `perfume_id`, statut collection, note personnelle 1–5, commentaire libre, `shared_notes`, `estimated_savings_eur`, formules & scores simulés (`saved_predictions`) | Exécution du service (Art. 6.1.b) | Supprimé immédiatement en cascade (`ON DELETE CASCADE`) à la clôture du compte | Supabase Postgres — UE (`eu-west-3`, Paris) |
| **Inférence Studio IA & Layering** | Calcul en temps réel (CatBoost + TreeSHAP & Layering `Smoothed_NPMI` via `POST /api/v1/predict/performance` et `POST /api/v1/layering/simulate`) | Composition olfactive ou couple d'IDs soumis ; vérification du JWT Bearer sans stockage PII automatique | Intérêt légitime sécurité (Art. 6.1.f) + Service | Éphémère (cache Redis anonyme par hash de composition, TTL 600s, sans `user_id`) | Serveur applicatif `ml-service` |

---

## 3. Minimisation des données & Cookies

- **Accès sans compte** : la vitrine `/`, le moteur d'exploration `/explorer` et les fiches parfums `/parfum/[id]` sont accessibles sans inscription.
- **Consentement explicite (Art. 7)** : lors de la création de compte sur `/connexion`, une case à cocher **non pré-cochée** recueille l'accord explicite de l'utilisateur et enregistre `consent_accepted_at` et `consent_version` dans `public.profiles` (`supabase/migrations/003_rgpd_compliance.sql`).
- **Cookies** : seuls les cookies techniques strictement nécessaires à la session Supabase SSR sont utilisés (**exemption de bandeau cookie CNIL** — zéro cookie publicitaire, zéro analytics tiers).
- **Propriété intellectuelle** : aucune image officielle de flacon protégée par droit d'auteur n'est collectée ni stockée (`FORBIDDEN_IMAGE_COLUMNS` vérifié par tests automatisés).

---

## 4. Mesures de sécurité techniques (Article 32 RGPD)

1. **Authentification asymétrique JWT (`ES256` JWKS)** : vérification cryptographique des tokens Supabase dans `catalog-api` et `ml-service` (`POST /api/v1/predict/performance` et `POST /api/v1/layering/simulate` retournent `401 Unauthorized` sans JWT valide, `403 Forbidden` pour sessions anonymes).
2. **Row Level Security (RLS) strict** : activé sur `public.profiles`, `public.saved_perfumes`, `public.saved_dupes` et `public.saved_predictions` (`(select auth.uid()) = user_id`), privilèges `anon` entièrement révoqués (`001_init_schema.sql` & `004_saved_predictions.sql`).
3. **Défense en profondeur Next.js** : protection serveur dans `src/middleware.ts` et dans les Server Components `/garde-robe` et `/predicteur`.
4. **Absence de PII dans les logs** : aucun e-mail, mot de passe ou token Bearer n'est journalisé dans les logs applicatifs FastAPI.
5. **Chiffrement** : TLS en transit (HTTPS), chiffrement au repos géré par Supabase (`eu-west-3`).

---

## 5. Exercice effectif des droits utilisateurs (Articles 15 à 20 RGPD)

Tous les droits clés sont implémentés en libre-service dans `/garde-robe` → onglet **Mon Profil** et documentés sur la page publique **`/confidentialite`** :

- **Droit d'information (Art. 13)** : page `/confidentialite` accessible depuis le pied de page et le formulaire d'inscription.
- **Droit de rectification (Art. 16)** : modification libre du nom affiché, du pseudo et de la famille olfactive.
- **Droit d'accès & portabilité (Art. 15 & 20)** : bouton **« Exporter mes données (JSON) »** téléchargeant l'intégralité des tables `profiles`, `saved_perfumes` et `saved_dupes` au format JSON structuré.
- **Droit à l'effacement / oubli (Art. 17)** : bouton **« Supprimer mon compte »** avec confirmation explicite (`SUPPRIMER`), appelant la RPC PostgreSQL sécurisée `public.delete_my_account()` (`SECURITY DEFINER`, `GRANT EXECUTE TO authenticated` uniquement) qui supprime `auth.users` et déclenche le `ON DELETE CASCADE` immédiat sur toutes les tables utilisateur (`profiles`, `saved_perfumes`, `saved_dupes`, `saved_predictions`).

---

## 6. Procédures de tri, rétention & purge des données personnelles (Art. 5.1.e — Critère `C4`)

Afin de garantir qu'aucune donnée personnelle obsolète, inutile ou excessive ne persiste dans le temps, les **procédures de tri et de purge** suivantes sont formalisées et outillées dans [`supabase/procedures/rgpd_retention_audit.sql`](../supabase/procedures/rgpd_retention_audit.sql) :

| Procédure de conformité | Mode d'exécution | Fréquence | Cible & Action concrète |
| :--- | :---: | :---: | :--- |
| **1. Expiration cache inférence** | **Automatisé** *(Redis TTL)* | **Continue (TTL `600 s`)** | Purge automatique de toutes les clés `ml:perf:*` et `ml:dupes:*` (déjà anonymisées par hash SHA-1, sans `user_id`). |
| **2. Rotation des logs techniques** | **Automatisé** *(Docker `json-file`)* | **Continue (`max-size: 10m`, `max-file: 3`, ≤ 90 j)** | Écrasement circulaire automatique des logs Nginx/FastAPI/Next.js (aucune PII journalisée). |
| **3. Contrôle 0 PII dans DuckDB OLAP** | **Automatisé** *(CI + Cron mensuel `data-refresh.yml`)* | **Chaque PR + Mensuel (1er du mois, 03h UTC)** | `data_contracts.py` (`compliance_no_pii_or_scraped_images`) bloque toute build si une colonne sensible apparaît dans `gold.*`. |
| **4. Audit conformité Art. 7 & minimisation schéma** | **Semi-automatisé** *(SQL `rgpd_retention_audit.sql` Audits 3–5)* | **Trimestriel** | Vérifie que 100 % des profils possèdent un `consent_accepted_at` horodaté, détecte toute colonne non minimisée dans `public.*`, et recense les simulations de test > 24 mois. |
| **5. Pré-alerte comptes inactifs (33 mois)** | **Semi-automatisé** *(SQL `rgpd_retention_audit.sql` Audit 1)* | **Trimestriel** | Identifie les comptes dont `COALESCE(last_sign_in_at, created_at) < NOW() - 33 months` afin d'envoyer une notification préalable avant suppression. |
| **6. Purge définitive comptes inactifs (> 36 mois)** | **Contrôlé** *(SQL Audit 2 + `auth.admin.deleteUser`)* | **Annuel (ou trimestriel à échéance)** | Effacement définitif des comptes inactifs > 3 ans déclenchant automatiquement `ON DELETE CASCADE` sur `profiles`, `saved_perfumes`, `saved_dupes` et `saved_predictions`. |
| **7. Effacement à la demande (Art. 17)** | **Automatisé self-service** *(RPC `delete_my_account()`)* | **Immédiat (temps réel)** | Suppression atomique immédiate à la demande de l'utilisateur depuis `/garde-robe`. |
