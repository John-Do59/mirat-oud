# Guide de Déploiement Production — Mir'at Oud (OVH VPS + Traefik v3 + Cloudflare)

Ce guide couvre la mise en production complète et sécurisée de **`miratoud.com`** sur un VPS OVH Ubuntu 24.04 / 26.04 LTS (VPS-2 : 4 vCores, 8 Go RAM, 75 Go NVMe, Europe - Madrid) avec :

- **Zero mot de passe SSH** (clé Ed25519 uniquement, `PermitRootLogin no`, utilisateur dédié `deploy`)
- **Fail2ban** (`backend = systemd`, mode `aggressive` sur `sshd`)
- **UFW strict** (SSH rate-limité + ports `80/443` restreints aux **IPs Cloudflare uniquement**)
- **Traefik v3** (`docker-compose.prod.yml`) avec certificats **Let's Encrypt ACME DNS-01** via Cloudflare, redirection canonique `www → miratoud.com`, headers OWASP et rate-limiting
- **Images Docker pré-compilées sur GHCR** (scan Trivy CRITICAL bloquant dans `cd-release.yml`)

---

## Étape 1 — Préparation locale sur Mac (avant ou dès livraison du VPS)

### 1.1 Générer une clé SSH dédiée Ed25519

```bash
ssh-keygen -t ed25519 -C "amaury@miratoud-vps" -f ~/.ssh/id_ed25519_miratoud
ssh-add --apple-use-keychain ~/.ssh/id_ed25519_miratoud
```

*(Pour le Déploiement Continu GitHub Actions, créez une 2e clé dédiée sans passphrase :)*
```bash
ssh-keygen -t ed25519 -C "github-actions@miratoud-cd" -f ~/.ssh/id_ed25519_miratoud_cd -N ""
```

### 1.2 Configurer Cloudflare (Domaine `miratoud.com`)

1. Ajoutez `miratoud.com` dans Cloudflare (plan **Free — 0 €**).
2. Remplacez les 2 serveurs DNS (NS) dans l'espace client OVH par ceux fournis par Cloudflare.
3. Vérifiez vos enregistrements DNS dans Cloudflare :

| Type | Nom | Valeur | Proxy Cloudflare |
|---|---|---|---|
| `A` | `@` (`miratoud.com`) | `<IPv4_VPS_OVH>` | **Proxied (nuage orange)** |
| `CNAME` | `www` | `miratoud.com` | **Proxied (nuage orange)** |
| `MX` / `TXT` (`SPF`, `DKIM`) | `@` | Enregistrements OVH Zimbra importés | **DNS Only (nuage gris)** |

4. Dans **Cloudflare → SSL/TLS → Overview**, sélectionnez **`Full (strict)`**.
5. Dans **Cloudflare → My Profile → API Tokens → Create Token** :
   - Créez un token personnalisé avec l'unique permission **`Zone → DNS → Edit`** limitée à la zone **`miratoud.com`**.
   - Conservez ce token pour `CF_DNS_API_TOKEN` dans `.env.prod`.

### 1.3 Configurer Supabase Auth & GitHub Actions

1. **Supabase Dashboard → Authentication → URL Configuration :**
   - **Site URL :** `https://miratoud.com`
   - **Redirect URLs :** `https://miratoud.com/**`
2. **GitHub → Settings → Secrets and variables → Actions → Variables :**
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://dtjczitvyeqfutppdvzu.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = `<clé publishable Supabase>`
   - `NEXT_PUBLIC_API_URL` = `https://miratoud.com/api/v1`
   - *(Pour activer le CD SSH auto au merge sur `main` :)* `DEPLOY_HOST=<IP_VPS>`, `DEPLOY_USER=deploy`, `DEPLOY_PATH=/opt/mirat-oud`, `DEPLOY_HEALTH_URL=https://miratoud.com`, et secret `DEPLOY_SSH_KEY` (contenu de `~/.ssh/id_ed25519_miratoud_cd`).

---

## Étape 2 — Sécurisation initiale du VPS OVH

### 2.1 Copier la clé SSH et créer l'utilisateur `deploy`

```bash
# Seule et unique connexion utilisant le mot de passe initial OVH :
ssh-copy-id -i ~/.ssh/id_ed25519_miratoud.pub ubuntu@<IP_VPS>
ssh -i ~/.ssh/id_ed25519_miratoud ubuntu@<IP_VPS>
```

Sur le VPS :
```bash
sudo adduser deploy
sudo usermod -aG sudo deploy
sudo mkdir -p /home/deploy/.ssh
sudo cp ~/.ssh/authorized_keys /home/deploy/.ssh/authorized_keys
# Optionnel : ajouter aussi la clé publique GitHub Actions CD dans authorized_keys
sudo chown -R deploy:deploy /home/deploy/.ssh
sudo chmod 700 /home/deploy/.ssh
sudo chmod 600 /home/deploy/.ssh/authorized_keys
```

> **Contrôle de sécurité obligatoire :** ouvrez un **2e terminal** sur votre Mac et vérifiez que `ssh -i ~/.ssh/id_ed25519_miratoud deploy@<IP_VPS>` fonctionne sans mot de passe **avant** de lancer le durcissement SSH !

### 2.2 Lancer le bootstrap sécurisé (SSH + Fail2ban + UFW Cloudflare + Docker)

Depuis votre session `deploy@<IP_VPS>` :
```bash
sudo mkdir -p /opt/mirat-oud && sudo chown -R deploy:deploy /opt/mirat-oud
git clone https://github.com/John-Do59/mirat-oud.git /opt/mirat-oud
cd /opt/mirat-oud
sudo bash infra/vps/bootstrap-vps.sh
```

Déconnectez-vous et reconnectez-vous (`exit` puis `ssh -i ~/.ssh/id_ed25519_miratoud deploy@<IP_VPS>`) pour activer le groupe `docker`.

---

## Étape 3 — Transférer les données Gold & démarrer la prod

### 3.1 Transférer DuckDB Gold + Modèles ML depuis votre Mac

Les artefacts lourds (`mirat_oud.duckdb`, `models/`) ne sont pas dans Git (`.gitignore`). Transférez-les via `rsync` chiffré sur SSH :

```bash
# Depuis votre Mac (/Users/amaury/Projects/mirat-oud)
rsync -avz --progress -e "ssh -i ~/.ssh/id_ed25519_miratoud" \
  services/ml-pipeline/data/gold/mirat_oud.duckdb \
  deploy@<IP_VPS>:/opt/mirat-oud/services/ml-pipeline/data/gold/

rsync -avz --progress -e "ssh -i ~/.ssh/id_ed25519_miratoud" \
  services/ml-pipeline/models/ \
  deploy@<IP_VPS>:/opt/mirat-oud/services/ml-pipeline/models/
```

### 3.2 Créer `.env.prod` et lancer la stack Traefik v3

Sur le VPS (`/opt/mirat-oud`) :
```bash
cp .env.prod.example .env.prod
chmod 600 .env.prod
nano .env.prod   # Renseigner CF_DNS_API_TOKEN, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, GRAFANA_ADMIN_PASSWORD

# Vérifier les permissions strictes sur acme.json
chmod 600 infra/traefik/acme/acme.json

# Connexion à GHCR (si images privées) puis pull & démarrage
docker compose -f docker-compose.prod.yml --env-file .env.prod pull
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d
```

*(Pour activer aussi Prometheus + Grafana en localhost uniquement :)*
```bash
docker compose -f docker-compose.prod.yml --env-file .env.prod --profile monitoring up -d
```

---

## Étape 4 — Vérifications post-déploiement

```bash
# 1. Statut des conteneurs & santé interne
docker compose -f docker-compose.prod.yml ps
curl -sf http://127.0.0.1:8001/health && echo ""
curl -sf http://127.0.0.1:8002/health && echo ""

# 2. HTTPS, redirection www -> apex, API & SEO bilingue FR/EN
curl -sI https://www.miratoud.com | grep -iE "HTTP/|location:"
curl -sI https://miratoud.com | grep -iE "HTTP/|content-security-policy|strict-transport-security"
curl -sf https://miratoud.com/api/v1/catalog/health && echo ""
curl -sf https://miratoud.com/api/v1/ml/health && echo ""
curl -sf https://miratoud.com/sitemap/0.xml | head -n 15

# 3. Accès sécurisé à Grafana depuis votre Mac (tunnel SSH uniquement, port jamais exposé)
ssh -i ~/.ssh/id_ed25519_miratoud -L 3001:127.0.0.1:3001 deploy@<IP_VPS>
# Puis ouvrir http://localhost:3001 sur votre Mac
```

---

## Étape 5 — Activer le Déploiement Continu automatique SSH (GitHub Actions)

Une fois cette étape terminée, chaque merge `develop → main` met à jour automatiquement `https://miratoud.com` avec smoke tests FR/EN + rollback automatique en cas d'erreur.

```bash
# 1. Sur votre Mac : créer une clé SSH dédiée uniquement au robot GitHub Actions (sans passphrase)
ssh-keygen -t ed25519 -C "github-actions@miratoud-cd" -f ~/.ssh/id_ed25519_miratoud_cd -N ""

# 2. Ajouter sa clé PUBLIQUE sur le VPS (utilisateur deploy)
cat ~/.ssh/id_ed25519_miratoud_cd.pub | ssh -i ~/.ssh/id_ed25519_miratoud deploy@<IP_VPS> "cat >> ~/.ssh/authorized_keys"

# 3. Pousser la clé PRIVÉE directement dans les GitHub Secrets (sans jamais la copier-coller ailleurs)
gh secret set DEPLOY_SSH_KEY < ~/.ssh/id_ed25519_miratoud_cd

# 4. Vérifier les variables de déploiement GitHub Actions
gh variable set DEPLOY_HOST --body "<IP_VPS>"
gh variable set DEPLOY_USER --body "deploy"
gh variable set DEPLOY_PATH --body "/opt/mirat-oud"
gh variable set DEPLOY_HEALTH_URL --body "https://miratoud.com"
```
