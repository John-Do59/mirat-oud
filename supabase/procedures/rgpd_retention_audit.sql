-- =============================================================================
-- Mir'at Oud (مِرْآة العُود) — Procédures de Tri, Rétention & Purge RGPD (Art. 5.1.e)
-- Fichier : supabase/procedures/rgpd_retention_audit.sql
-- Référence RNCP37827 : Compétence C4 (procédures de tri des données personnelles)
-- =============================================================================
-- Fréquences d'exécution documentées dans docs/RGPD_COMPLIANCE.md :
--   1. Contrôle mensuel (1er du mois, automatisé via CI/cron) :
--      - Zéro PII dans DuckDB Gold (`data_contracts.py::compliance_no_pii_or_scraped_images`)
--      - Rotation logs techniques Docker (`max-size: 10m`, `max-file: 3`, rétention <= 90j)
--      - Expiration automatique du cache Redis anonyme (`TTL <= 600s`)
--   2. Audit trimestriel (administrateur DPO / Supabase SQL Editor) :
--      - Identification des comptes sans preuve de consentement horodatée (Art. 7)
--      - Identification des lignes orphelines éventuelles (garde-fou intégrité CASCADE)
--   3. Tri & Purge annuelle (1 fois / an ou alerte 33 mois -> suppression à 36 mois) :
--      - Identification des comptes inactifs depuis > 33 mois (relance e-mail de maintien)
--      - Suppression définitive des comptes inactifs depuis > 36 mois (3 ans)
-- =============================================================================

-- [AUDIT 1 — TRIMESTRIEL] Détecter les comptes inactifs > 33 mois (pré-alerte avant purge 36 mois)
SELECT
    u.id AS user_id,
    u.created_at,
    u.last_sign_in_at,
    AGE(NOW(), COALESCE(u.last_sign_in_at, u.created_at)) AS inactivity_duration
FROM auth.users u
WHERE COALESCE(u.last_sign_in_at, u.created_at) < NOW() - INTERVAL '33 months'
  AND COALESCE(u.last_sign_in_at, u.created_at) >= NOW() - INTERVAL '36 months'
ORDER BY inactivity_duration DESC;

-- [AUDIT 2 — ANNUEL / PURGE] Lister les comptes éligibles à la purge définitive (> 36 mois d'inactivité)
-- Remarque : l'effacement réel s'effectue via l'API Admin Supabase Auth (`auth.admin.deleteUser(id)`),
-- qui déclenche automatiquement ON DELETE CASCADE sur public.profiles, saved_perfumes,
-- saved_dupes et saved_predictions.
SELECT
    u.id AS user_id,
    u.created_at,
    u.last_sign_in_at,
    (SELECT COUNT(*) FROM public.saved_perfumes sp WHERE sp.user_id = u.id) AS saved_perfumes_count,
    (SELECT COUNT(*) FROM public.saved_dupes sd WHERE sd.user_id = u.id) AS saved_dupes_count,
    (SELECT COUNT(*) FROM public.saved_predictions spr WHERE spr.user_id = u.id) AS saved_predictions_count,
    (SELECT COUNT(*) FROM public.recommendation_feedback rf WHERE rf.user_id = u.id) AS recommendation_feedback_count
FROM auth.users u
WHERE COALESCE(u.last_sign_in_at, u.created_at) < NOW() - INTERVAL '36 months'
ORDER BY u.last_sign_in_at ASC NULLS FIRST;

-- [AUDIT 3 — TRIMESTRIEL] Vérifier la conformité Art. 7 (preuve de consentement sur tous les profils)
SELECT
    COUNT(*) AS total_profiles,
    COUNT(*) FILTER (WHERE consent_accepted_at IS NOT NULL) AS profiles_with_consent,
    COUNT(*) FILTER (WHERE consent_accepted_at IS NULL) AS profiles_missing_consent
FROM public.profiles;

-- [AUDIT 4 — TRIMESTRIEL] Vérifier l'absence de données personnelles inutiles / commentaires surdimensionnés
-- (Garde-fou minimisation Art. 5.1.c : vérifier qu'aucune table publique ne stocke d'adresse IP ou de secret)
SELECT
    table_name,
    column_name,
    data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND column_name ~* '(ip_address|password|secret|token|phone|address|iban|card)'
ORDER BY table_name, column_name;

-- [AUDIT 5 — TRIMESTRIEL] Purge des prédictions IA de test anciennes (> 24 mois) si souhaitée par politique interne
-- (En mode dry-run SELECT d'abord ; décommenter DELETE uniquement lors de la fenêtre de maintenance annuelle)
SELECT
    COUNT(*) AS predictions_older_than_24_months
FROM public.saved_predictions
WHERE created_at < NOW() - INTERVAL '24 months';
