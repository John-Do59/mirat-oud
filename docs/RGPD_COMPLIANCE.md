# Dossier de Conformité RGPD & Propriété Intellectuelle — Mir'at Oud (مِرْآة العُود)

> **Responsable de traitement :** Amaury Rammanat — Projet **Mir'at Oud** (`https://miratoud.com`)  
> **Contact DPO / Exercice des droits :** `contact@miratoud.com`  
> **Version :** 2026-12 (Production v1.3)  
> **Cadre réglementaire :** Règlement (UE) 2016/679 (RGPD), Loi Informatique et Libertés, LCEN (`https://miratoud.com/mentions-legales`) & AI Act (transparence et explicabilité)

---

## 1. Principe directeur : *Privacy by Design* & Séparation OLTP / OLAP

L'architecture de **Mir'at Oud** isole par conception les données personnelles des données analytiques & d'intelligence artificielle :

| Couche | Moteur & Localisation | Données stockées | PII présentes ? |
|---|---|---|---|
| **OLTP (Espace Utilisateur & Votes)** | **PostgreSQL 17 (Supabase, région `eu-west-3` Paris, UE)** | Comptes (`auth.users`), profils (`public.profiles`), favoris (`public.saved_perfumes`), comparaisons (`public.saved_dupes`), prédictions & layerings (`public.saved_predictions`), micro-votes `👍/👎` (`public.recommendation_feedback`) + compteurs publics anonymes (`public.recommendation_feedback_aggregates`) | **Oui (minimisées sur 5 tables RLS ; 0 PII sur agrégats)** |
| **OLAP (Catalogue & ML)** | **DuckDB (`read_only=True`) sur VPS OVHcloud (Madrid, UE)** | 140 237 fiches parfums publiques, notes (`85` concepts), `85` molécules PubChem NIH + `75` Pyrfume GoodScents, `160` maisons Scento (`CC BY 4.0`), `683` prix publics vérifiés | **Non — 0 % PII** |
| **Télémétrie & Cache** | **Redis 7.4 (VPS OVHcloud Madrid, UE)** | Cache lecture par hash SHA-1 (`TTL 45–600 s`) + `ZSET` hebdomadaire anonyme `mirat:trending:weekly:<YYYY-WW>` (`perfume_id → compteur`, `TTL 14j`, sans IP ni `user_id`) | **Non — 0 % PII** |
| **Modèles IA (`ml-service`)** | **Sparse Cosine v3.2 + CatBoost PairLogit v4.2 + CatBoost/SHAP v3.2 + Layering `Smoothed_NPMI` v1.2** | Matrices numériques de composition olfactive, affinités NPMI et arbres de décision | **Non — 0 % PII** |

---

## 2. Registre simplifié des traitements (Article 30 RGPD)

| Traitement | Finalité | Catégories de données | Base légale (Art. 6) | Durée de conservation | Sous-traitant / Localisation |
|---|---|---|---|---|---|
| **Gestion de compte & Authentification** | Inscription, confirmation e-mail, connexion sécurisée, accès au Studio Prédictif IA (`/predicteur`) et à la Garde-Robe (`/garde-robe`) | Email, hash mot de passe (bcrypt/Argon2), UUID `sub`, horodatage & version du consentement | Consentement (Art. 6.1.a) + Exécution du service (Art. 6.1.b) | Durée de vie du compte (suppression immédiate sur demande ou 3 ans d'inactivité) | **Supabase** — UE (`eu-west-3`, Paris) |
| **Garde-Robe, Comparaisons, Prédictions & Micro-feedback IA** | Sauvegarde de favoris, notes personnelles, comparaisons d'alternatives, simulations Studio/Layering et votes `👍/👎` (`recommendation_feedback`) | `perfume_id`, statut collection, note personnelle 1–5, commentaire libre, `shared_notes`, `estimated_savings_eur`, formules simulées (`saved_predictions`), `vote` & `reason_tag` (`recommendation_feedback`) | Exécution du service (Art. 6.1.b) & Consentement explicite (Art. 6.1.a) | Supprimé immédiatement en cascade (`ON DELETE CASCADE`) à la clôture du compte (avec décrémentation atomique des agrégats anonymes) | **Supabase Postgres** — UE (`eu-west-3`, Paris) |
| **Hébergement applicatif, Inférence IA & Tendances anonymes** | Exécution temps réel de Next.js 15, `catalog-api`, `ml-service` (CatBoost + TreeSHAP & Layering `Smoothed_NPMI`), reverse proxy Traefik v3.8 et compteur hebdomadaire anonyme des parfums consultés | Composition olfactive ou couple d'IDs soumis ; vérification JWT Bearer sans stockage PII ; compteur agrégé `perfume_id` dans Redis `ZSET` (filtre anti-bot UA, aucune IP / aucun `user_id` stocké) ; logs techniques rotatifs | Intérêt légitime sécurité (Art. 6.1.f) + Service | Éphémère (cache Redis SHA-1 `45–600 s`, `ZSET` tendances TTL `14 j`, logs JSON rotatifs `10m × 5`) | **OVHcloud SAS** — VPS Europe (Madrid, Espagne — UE) |
| **Protection réseau WAF, CDN & DNS** | Protection anti-DDoS L3/L4/L7, chiffrement TLS `Full (strict)`, mise en cache des ressources statiques `.webp`/JS/CSS | Métadonnées techniques de connexion réseau (adresse IP, en-têtes HTTP) | Intérêt légitime sécurité (Art. 6.1.f) | Rétention technique minimale (Cloudflare DPA) | **Cloudflare, Inc.** — DPA RGPD & EU-US Data Privacy Framework |
| **Messagerie de contact & droits RGPD** | Réponse aux demandes utilisateurs, partenaires et exercice des droits RGPD (`contact@miratoud.com`) | Adresse e-mail et contenu du message envoyé volontairement | Consentement / Obligation légale (Art. 6.1.c) | 1 à 3 ans maximum après le dernier échange | **OVHcloud Zimbra** — France (UE) |

---

## 3. Minimisation, Cookies & Propriété Intellectuelle

- **Accès sans compte** : l'accueil `/`, `/en`, `/explorer`, `/parfum/[id]`, `/maisons/[slug]` et `/familles/[slug]` sont accessibles sans inscription.
- **Consentement explicite (Art. 7)** : lors de la création de compte sur `/connexion`, une case à cocher **non pré-cochée** recueille l'accord explicite et enregistre `consent_accepted_at` et `consent_version` dans `public.profiles` (`003_rgpd_compliance.sql`).
- **Cookies** : seuls les cookies techniques strictement nécessaires à la session Supabase SSR et à la préférence de langue/thème sont utilisés (**exemption de bandeau cookie CNIL** — zéro cookie publicitaire, zéro tracker analytics tiers).
- **Transparence LCEN** : page publique dédiée **`/mentions-legales`** (FR & EN) détaillant l'éditeur, l'hébergeur OVHcloud, le contact `contact@miratoud.com` et les licences des sources ouvertes.
- **Propriété intellectuelle** : aucune image officielle de flacon protégée par droit d'auteur n'est collectée ni stockée (`FORBIDDEN_IMAGE_COLUMNS` vérifié par Data Contract) ; le code source de Mir'at Oud est protégé par la licence **Tous droits réservés (`LICENSE`, © 2026 Amaury Rammanat)** avec consultation ouverte pour l'évaluation RNCP6.

---

## 4. Mesures de sécurité techniques (Article 32 RGPD)

1. **Authentification asymétrique JWT (`ES256` JWKS)** : vérification cryptographique dans `catalog-api` et `ml-service` (`401 Unauthorized` sans JWT valide, `403 Forbidden` si anonyme) ; callback `/auth/callback` durci derrière Traefik (`x-forwarded-host/proto`, zéro fuite d'origine interne).
2. **Row Level Security (RLS) strict (`6` tables, `21` policies)** : activé sur `profiles`, `saved_perfumes`, `saved_dupes`, `saved_predictions` et `recommendation_feedback` (`(select auth.uid()) = user_id`, `USING` + `WITH CHECK`, privilèges `anon` révoqués) ; `recommendation_feedback_aggregates` (0 PII) exposée en lecture seule (`SELECT`) et mise à jour atomiquement par triggers dans le schéma non exposé `private`.
3. **Durcissement infrastructure OVH + Cloudflare + Traefik v3.8** : SSH clé Ed25519 uniquement (`PermitRootLogin no`, `PasswordAuthentication no`), Fail2ban agressif (`systemd` + `ufw`), pare-feu UFW n'autorisant `80/443` qu'aux IPs Cloudflare, TLS `Full (strict)` + HSTS 1 an + CSP, rate limiting Traefik (`429`), ports internes liés à `127.0.0.1` (Grafana/Prometheus accessibles exclusivement par tunnel SSH).
4. **Absence de PII dans les logs** : aucun e-mail, mot de passe ou token Bearer n'est journalisé dans les logs applicatifs FastAPI.

---

## 5. Exercice effectif des droits utilisateurs (Articles 15 à 20 RGPD)

Tous les droits clés sont implémentés en libre-service dans `/garde-robe` → onglet **Mon Profil** (accessible directement en un clic depuis la barre de navigation) et documentés sur **`/confidentialite`** :

- **Droit d'information (Art. 13)** : pages `/confidentialite` et `/mentions-legales` accessibles en FR et en EN depuis le pied de page.
- **Droit de rectification (Art. 16)** : modification libre du nom affiché, du pseudo et de la famille olfactive.
- **Droit d'accès & portabilité (Art. 15 & 20)** : bouton **« Exporter mes données (JSON) »** téléchargeant l'intégralité des 5 tables utilisateur (`profiles`, `saved_perfumes`, `saved_dupes`, `saved_predictions`, `recommendation_feedback`).
- **Droit à l'effacement / oubli (Art. 17)** : bouton **« Supprimer mon compte »** avec confirmation explicite (`SUPPRIMER`), appelant la RPC `public.delete_my_account()` (`SECURITY DEFINER`, `GRANT EXECUTE TO authenticated` uniquement) qui supprime `auth.users` et déclenche le `ON DELETE CASCADE` immédiat sur toutes les tables utilisateur.

---

## 6. Procédures de tri, rétention & purge des données personnelles (Art. 5.1.e — Critère `C4`)

Formalisées et outillées dans [`supabase/procedures/rgpd_retention_audit.sql`](../supabase/procedures/rgpd_retention_audit.sql) :

| Procédure de conformité | Mode d'exécution | Fréquence | Cible & Action concrète |
| :--- | :---: | :---: | :--- |
| **1. Expiration cache inférence & tendances anonymes** | **Automatisé** *(Redis TTL)* | **Continue (`TTL 45–600 s` / `14 j`)** | Purge automatique des clés `ml:*` (hash SHA-1) et des `ZSET` hebdomadaires `mirat:trending:weekly:*` (0 PII). |
| **2. Rotation des logs techniques** | **Automatisé** *(Docker `json-file`)* | **Continue (`max-size: 10m`, `max-file: 5`, ≤ 90 j)** | Écrasement circulaire automatique des logs Traefik/FastAPI/Next.js (aucune PII journalisée). |
| **3. Contrôle 0 PII dans DuckDB OLAP** | **Automatisé** *(CI + Cron mensuel `data-refresh.yml`)* | **Chaque PR + Mensuel (1er du mois, 03h UTC)** | `data_contracts.py` (`compliance_no_pii_or_scraped_images`) bloque toute build si une colonne sensible apparaît dans `gold.*`. |
| **4. Audit conformité Art. 7 & minimisation schéma** | **Semi-automatisé** *(SQL `rgpd_retention_audit.sql` Audits 3–5)* | **Trimestriel** | Vérifie que 100 % des profils possèdent un `consent_accepted_at` horodaté et détecte toute colonne non minimisée. |
| **5. Pré-alerte comptes inactifs (33 mois)** | **Semi-automatisé** *(SQL `rgpd_retention_audit.sql` Audit 1)* | **Trimestriel** | Identifie les comptes inactifs depuis 33 mois pour notification préalable avant purge. |
| **6. Purge définitive comptes inactifs (> 36 mois)** | **Contrôlé** *(SQL Audit 2 + `auth.admin.deleteUser`)* | **Annuel (ou trimestriel à échéance)** | Effacement définitif des comptes inactifs > 3 ans avec `ON DELETE CASCADE`. |
| **7. Effacement à la demande (Art. 17)** | **Automatisé self-service** *(RPC `delete_my_account()`)* | **Immédiat (temps réel)** | Suppression atomique immédiate à la demande de l'utilisateur depuis `/garde-robe`. |
