import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../../..");
const SHOTS_DIR =
  process.env.SHOTS_DIR ||
  "/Users/amaury/.gemini/antigravity/brain/6487b019-f2e4-4622-ad59-643df7e9970e/scratch/carousel_shots_jpg";
const SLIDES_DIR = path.join(__dirname, "slides");
const PDF_PATH = path.join(__dirname, "Mirat_Oud_Demo_Dupe_Carousel.pdf");
const HTML_PATH = "/tmp/mirat-oud-linkedin-carousel.html";
const CHROME_BIN = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PORT = 9335;
const USER_DATA_DIR = "/tmp/chrome-mirat-carousel-render";

fs.mkdirSync(SLIDES_DIR, { recursive: true });
fs.rmSync(USER_DATA_DIR, { recursive: true, force: true });

function dataUri(filePath, mime = "image/png") {
  const buf = fs.readFileSync(filePath);
  return `data:${mime};base64,${buf.toString("base64")}`;
}

const medallionUri = dataUri(
  path.join(REPO_ROOT, "services/web/public/brand/mirat-oud-medallion-256.webp"),
  "image/webp"
);
const shot1 = dataUri(path.join(SHOTS_DIR, "01_home_hero_dark.jpg"), "image/jpeg");
const shot2 = dataUri(path.join(SHOTS_DIR, "02_search_althair_live.jpg"), "image/jpeg");
const shot3 = dataUri(path.join(SHOTS_DIR, "03_home_hero_light.jpg"), "image/jpeg");
const shot4 = dataUri(path.join(SHOTS_DIR, "04_explorer_light.jpg"), "image/jpeg");
const shot5 = dataUri(path.join(SHOTS_DIR, "05_althair_sheet_top.jpg"), "image/jpeg");
const shot6 = dataUri(path.join(SHOTS_DIR, "06_althair_dupes_champion.jpg"), "image/jpeg");
const shot7 = dataUri(path.join(SHOTS_DIR, "07_br540_dupes_champion.jpg"), "image/jpeg");

function slideShell(num, total, kicker, contentHtml, footerRight = "Glissez →") {
  const numStr = String(num).padStart(2, "0");
  const totStr = String(total).padStart(2, "0");
  const dots = Array.from({ length: total }, (_, i) => {
    const active = i + 1 === num;
    return `<span class="dot ${active ? "dot-active" : ""}"></span>`;
  }).join("");

  return `
  <section class="slide" data-slide="${num}">
    <div class="orb orb-1"></div>
    <div class="orb orb-2"></div>
    <div class="frame">
      <header class="top-bar">
        <div class="brand-lockup">
          <img src="${medallionUri}" alt="Mir'at Oud" class="brand-logo" />
          <div class="brand-text">
            <div class="brand-names">
              <span class="brand-latin">Mir&apos;at <em>Oud</em></span>
              <span class="brand-arabic" lang="ar" dir="rtl">مِرْآة العُود</span>
            </div>
            <span class="brand-sub">BY MORY AI LABS</span>
          </div>
        </div>
        <div class="slide-badge">
          <span class="kicker-dot"></span>
          <span>${kicker}</span>
          <span class="badge-sep">•</span>
          <span class="slide-num">${numStr} / ${totStr}</span>
        </div>
      </header>

      <main class="slide-body">
        ${contentHtml}
      </main>

      <footer class="bottom-bar">
        <div class="progress-dots">${dots}</div>
        <div class="footer-right">${footerRight}</div>
      </footer>
    </div>
  </section>`;
}

const slides = [
  // SLIDE 1 — COVER / HOOK
  slideShell(
    1,
    7,
    "DÉMO PRODUIT · IA & PARFUMERIE",
    `
      <div class="hero-copy">
        <p class="eyebrow">DÉMONSTRATION LIVE DE L'APPLICATION</p>
        <h1 class="headline headline-xl">
          Trouver le <span class="gold">dupe oriental parfait</span> d'un parfum de niche en <span class="gold">1,13 ms</span>.
        </h1>
        <p class="subtitle">
          Retour en images réelles sur <strong>Mir'at Oud</strong> : de la recherche instantanée jusqu'au champion oriental classé par notre moteur IA sans boîte noire.
        </p>
      </div>

      <div class="browser-window browser-hero">
        <div class="browser-chrome">
          <span class="win-dots"><i></i><i></i><i></i></span>
          <span class="win-url">mirat-oud.app — Accueil · Liquid Glass</span>
          <span class="win-pill">LIVE</span>
        </div>
        <div class="browser-viewport">
          <img src="${shot1}" alt="Page d'accueil Mir'at Oud Dark Mode" class="shot-img shot-top" />
        </div>
      </div>

      <div class="kpi-strip kpi-3">
        <div class="kpi-card">
          <span class="kpi-val">140 237</span>
          <span class="kpi-lbl">Fragrances unifiées</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-val">7 887</span>
          <span class="kpi-lbl">Parfums orientaux</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-val">1,13 ms</span>
          <span class="kpi-lbl">Reranking LightGBM</span>
        </div>
      </div>
    `,
    "Swipez pour la démo live →"
  ),

  // SLIDE 2 — STEP 1: LIVE SEARCH "ALTHAIR"
  slideShell(
    2,
    7,
    "ÉTAPE 01 · RECHERCHE LIVE",
    `
      <div class="slide-head">
        <p class="eyebrow">CAS RÉEL N°1 · PARFUMS DE MARLY ALTHAÏR</p>
        <h2 class="headline">
          On tape <span class="gold">« Althair »</span> — l'autocomplétion cible la référence instantanément.
        </h2>
        <p class="subtitle">
          Tolérance aux accents et abréviations (<em>PdM, YSL, MFK…</em>), détection de la famille olfactive et accès direct aux dupes orientaux en 1 clic.
        </p>
      </div>

      <div class="browser-window browser-tall">
        <div class="browser-chrome">
          <span class="win-dots"><i></i><i></i><i></i></span>
          <span class="win-url">mirat-oud.app — Recherche instantanée</span>
          <span class="win-pill">&lt; 15 ms · DuckDB Gold</span>
        </div>
        <div class="browser-viewport">
          <img src="${shot2}" alt="Autocomplétion live pour Althaïr sur Mir'at Oud" class="shot-img shot-top" />
        </div>
      </div>

      <div class="callout-bar">
        <div class="callout-item">
          <span class="callout-k">REQUÊTE</span>
          <span class="callout-v">« Althair » → Althaïr (Parfums de Marly · 2023)</span>
        </div>
        <div class="callout-pill">Famille : Gourmand &amp; Vanille</div>
      </div>
    `,
    "Étape 02 : Fiche olfactive →"
  ),

  // SLIDE 3 — STEP 2: ALTHAIR FRAGRANCE SHEET
  slideShell(
    3,
    7,
    "ÉTAPE 02 · ADN OLFACTIF",
    `
      <div class="slide-head">
        <p class="eyebrow">PROFIL COMPLET · PYRAMIDE &amp; SCORES COMMUNAUTÉ</p>
        <h2 class="headline">
          La fiche <span class="gold">Althaïr</span> décryptée avant même de comparer.
        </h2>
        <p class="subtitle">
          Note globale <strong>4,40/5</strong> (11 692 votes), Tenue <strong>3,81/5</strong>, Sillage <strong>2,48/4</strong>, récit olfactif et 45 concepts de notes normalisés par volatilité.
        </p>
      </div>

      <div class="browser-window browser-tall">
        <div class="browser-chrome">
          <span class="win-dots"><i></i><i></i><i></i></span>
          <span class="win-url">mirat-oud.app/parfum/84109 — Althaïr</span>
          <span class="win-pill">11 692 votes</span>
        </div>
        <div class="browser-viewport">
          <img src="${shot5}" alt="Fiche parfum Althaïr Parfums de Marly" class="shot-img shot-top" />
        </div>
      </div>

      <div class="callout-bar">
        <div class="callout-item">
          <span class="callout-k">SIGNATURE CLÉ</span>
          <span class="callout-v">Cannelle · Fleur d'Oranger · Vanille Bourbon · Praline · Musc</span>
        </div>
        <div class="callout-pill">Bouton : Comparer les Dupes</div>
      </div>
    `,
    "Étape 03 : Le Champion IA →"
  ),

  // SLIDE 4 — STEP 3: CHAMPION DUPE ON ALTHAIR (LIQUID BRUN)
  slideShell(
    4,
    7,
    "ÉTAPE 03 · RÉSULTAT DUPE IA",
    `
      <div class="slide-head">
        <p class="eyebrow">CHAMPION ORIENTAL PRÉDIT N°1 SUR 7 743 CANDIDATS</p>
        <h2 class="headline">
          <span class="gold">Liquid Brun</span> (French Avenue) — <span class="emerald">92 % Match</span>.
        </h2>
        <p class="subtitle">
          Classé <strong>N°1</strong> par le reranker LightGBM : <strong>10 notes</strong> &amp; <strong>6 accords en commun</strong>, <strong>+0,2 Sillage</strong>, confirmé par <strong>2 813 avis (96 %)</strong>.
        </p>
      </div>

      <div class="browser-window browser-tall browser-gold">
        <div class="browser-chrome">
          <span class="win-dots"><i></i><i></i><i></i></span>
          <span class="win-url">mirat-oud.app/parfum/84109#dupes-orientaux</span>
          <span class="win-pill pill-emerald">92 % MATCH · N°1</span>
        </div>
        <div class="browser-viewport">
          <img src="${shot6}" alt="Champion Oriental N°1 Liquid Brun pour Althaïr" class="shot-img shot-top" />
        </div>
      </div>

      <div class="tags-row">
        <span class="tag-pill tag-gold">Validé communauté : 2 813 avis (96 %)</span>
        <span class="tag-pill">Tenue 3,9/5</span>
        <span class="tag-pill tag-emerald">+0,2 Sillage</span>
        <span class="tag-pill">10 notes communes</span>
      </div>
    `,
    "2e démo live : BR540 →"
  ),

  // SLIDE 5 — SECOND LIVE PROOF: BACCARAT ROUGE 540 -> CLUB DE NUIT UNTOLD
  slideShell(
    5,
    7,
    "SECONDE DÉMO · BACCARAT ROUGE 540",
    `
      <div class="slide-head">
        <p class="eyebrow">MÊME MOTEUR · AUTRE ICÔNE DE NICHE</p>
        <h2 class="headline">
          Baccarat Rouge 540 → <span class="gold">Club de Nuit Untold</span> (<span class="emerald">94 %</span>).
        </h2>
        <p class="subtitle">
          Face à Maison Francis Kurkdjian, l'IA remonte <strong>Armaf (~38 € / 100 ml)</strong> en N°1 : 6 notes &amp; 7 accords partagés, validé par <strong>977 avis (88 %)</strong>.
        </p>
      </div>

      <div class="browser-window browser-tall browser-gold">
        <div class="browser-chrome">
          <span class="win-dots"><i></i><i></i><i></i></span>
          <span class="win-url">mirat-oud.app/parfum/33519#dupes-orientaux</span>
          <span class="win-pill pill-emerald">94 % MATCH · ~38 €</span>
        </div>
        <div class="browser-viewport">
          <img src="${shot7}" alt="Champion Oriental N°1 Club de Nuit Untold pour Baccarat Rouge 540" class="shot-img shot-top" />
        </div>
      </div>

      <div class="callout-bar">
        <div class="callout-item">
          <span class="callout-k">PIPELINE IA EN 2 ÉTAGES</span>
          <span class="callout-v">Retrieval Cosinus CSR (Top-60) → Reranker LightGBM LambdaRank (+89 % P@1)</span>
        </div>
      </div>
    `,
    "Design & Mode Clair →"
  ),

  // SLIDE 6 — DUAL LUXURY UX: HAUSSMANN LIGHT MODE + LIQUID GLASS
  slideShell(
    6,
    7,
    "UX LUXE · LIQUID GLASS & DUAL THEME",
    `
      <div class="slide-head">
        <p class="eyebrow">DIRECTION ARTISTIQUE · ACCESSIBILITÉ WCAG AA/AAA</p>
        <h2 class="headline">
          Obsidienne Nocturne &amp; <span class="gold">Mode Clair Haussmannien</span>.
        </h2>
        <p class="subtitle">
          Barre de navigation <strong>Liquid Glass style iOS 26</strong>, filtres instantanés par famille, concentration ou genre, et contrastes calibrés sur fond ivoire.
        </p>
      </div>

      <div class="dual-stack">
        <div class="browser-window browser-dual-top">
          <div class="browser-chrome">
            <span class="win-dots"><i></i><i></i><i></i></span>
            <span class="win-url">mirat-oud.app — Mode Clair Ivoire &amp; Or Feuille</span>
            <span class="win-pill">iOS 26 Glass</span>
          </div>
          <div class="browser-viewport">
            <img src="${shot3}" alt="Mode Clair Haussmannien Mir'at Oud" class="shot-img shot-top" />
          </div>
        </div>

        <div class="browser-window browser-dual-bottom">
          <div class="browser-chrome">
            <span class="win-dots"><i></i><i></i><i></i></span>
            <span class="win-url">mirat-oud.app/explorer?oriental=true — 7 887 résultats</span>
            <span class="win-pill">Filtres Live</span>
          </div>
          <div class="browser-viewport">
            <img src="${shot4}" alt="Catalogue Explorer Mode Clair Haussmannien" class="shot-img shot-mid" />
          </div>
        </div>
      </div>
    `,
    "Sous le capot & GitHub →"
  ),

  // SLIDE 7 — ARCHITECTURE UNDER THE HOOD + CTA
  slideShell(
    7,
    7,
    "ARCHITECTURE & OPEN SOURCE",
    `
      <div class="slide-head">
        <p class="eyebrow">UN PROJET FULL-STACK, DATA &amp; MLOPS DE BOUT EN BOUT</p>
        <h2 class="headline">
          Ce qui tourne <span class="gold">sous le capot</span> de Mir'at Oud.
        </h2>
      </div>

      <div class="arch-grid">
        <div class="arch-card">
          <span class="arch-num">01</span>
          <h3>Data Medallion &amp; Hybride</h3>
          <p>Pipeline Bronze → Silver → Gold automatisé. <strong>DuckDB Gold</strong> en lecture seule (&lt;15 ms) pour l'analytique + <strong>Supabase Postgres</strong> (Auth JWKS ES256, RLS strict, RGPD).</p>
        </div>
        <div class="arch-card">
          <span class="arch-num">02</span>
          <h3>Dupe Match 2 Étages</h3>
          <p>Retrieval CSR cosinus hybride puis reranker <strong>LightGBM LambdaRank</strong> (protocole Zéro-Fuite) : <strong>P@1 +89,3 %</strong> et <strong>NDCG@10 +51,5 %</strong> en 1,13 ms.</p>
        </div>
        <div class="arch-card">
          <span class="arch-num">03</span>
          <h3>Prédiction &amp; IA Explicable</h3>
          <p><strong>CatBoost</strong> (486 features) pour prédire tenue, sillage et saisonnalité + <strong>TreeSHAP</strong> natif pour expliquer l'impact de chaque note en français clair.</p>
        </div>
        <div class="arch-card">
          <span class="arch-num">04</span>
          <h3>Production &amp; Observabilité</h3>
          <p><strong>Next.js 15</strong>, 2 APIs <strong>FastAPI</strong>, Nginx (rate-limiting &amp; CSP), Docker multi-stage non-root, Prometheus/Grafana, MLflow, Drift PSI/KS &amp; <strong>76/76 tests PASS</strong>.</p>
        </div>
      </div>

      <div class="cta-box">
        <div class="cta-top">
          <img src="${medallionUri}" alt="Mir'at Oud" class="cta-medallion" />
          <div>
            <p class="cta-title">Quel parfum de niche voulez-vous tester en commentaire ?</p>
            <p class="cta-sub">Dites-moi le nom — je fais tourner Mir'at Oud et je vous réponds avec le Top-3 des dupes orientaux &amp; le score d'ADN commun.</p>
          </div>
        </div>
        <div class="cta-link-row">
          <span class="cta-url">github.com/John-Do59/mirat-oud</span>
          <span class="cta-badge">Code · 5 Notebooks ML · Docs Architecture</span>
        </div>
      </div>
    `,
    "Commentez votre parfum ↓"
  ),
];

const html = `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <title>Mir'at Oud — Carrousel Démo Recherche de Dupe (LinkedIn)</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600&family=Jost:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: 1080px 1350px;
      margin: 0;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 1080px;
      background: #07060a;
      color: #f8f4ec;
      font-family: "Jost", -apple-system, BlinkMacSystemFont, sans-serif;
      -webkit-font-smoothing: antialiased;
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }

    .slide {
      position: relative;
      width: 1080px;
      height: 1350px;
      overflow: hidden;
      page-break-after: always;
      break-after: page;
      background:
        radial-gradient(ellipse 78% 48% at 18% 8%, rgba(196, 138, 36, 0.22) 0%, transparent 62%),
        radial-gradient(ellipse 68% 46% at 88% 92%, rgba(110, 28, 66, 0.22) 0%, transparent 64%),
        linear-gradient(180deg, #0b0910 0%, #07060a 52%, #040307 100%);
      padding: 40px;
    }
    .slide:last-child { page-break-after: auto; break-after: auto; }

    .orb {
      position: absolute;
      border-radius: 9999px;
      filter: blur(90px);
      pointer-events: none;
      opacity: 0.45;
    }
    .orb-1 { width: 420px; height: 420px; top: -110px; right: -80px; background: rgba(230, 185, 76, 0.30); }
    .orb-2 { width: 380px; height: 380px; bottom: -100px; left: -90px; background: rgba(154, 42, 86, 0.25); }

    .frame {
      position: relative;
      z-index: 2;
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      border-radius: 36px;
      border: 1px solid rgba(236, 208, 124, 0.22);
      background: linear-gradient(165deg, rgba(255, 250, 238, 0.045) 0%, rgba(12, 10, 17, 0.62) 48%, rgba(7, 6, 10, 0.78) 100%);
      box-shadow: inset 0 1px 0 rgba(255, 248, 226, 0.22), 0 32px 80px rgba(0, 0, 0, 0.75);
      padding: 36px 44px 32px;
    }

    /* Header */
    .top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 22px;
      border-bottom: 1px solid rgba(236, 208, 124, 0.14);
    }
    .brand-lockup { display: flex; align-items: center; gap: 14px; }
    .brand-logo { width: 52px; height: 52px; border-radius: 9999px; object-fit: contain; }
    .brand-names { display: flex; align-items: baseline; gap: 12px; }
    .brand-latin {
      font-family: "Cormorant Garamond", Georgia, serif;
      font-size: 30px;
      font-weight: 600;
      color: #fffaf0;
      letter-spacing: 0.02em;
    }
    .brand-latin em { font-style: italic; color: #f0cf78; }
    .brand-arabic {
      font-family: "Amiri", serif;
      font-size: 26px;
      color: #ebc564;
    }
    .brand-sub {
      display: block;
      font-size: 12px;
      letter-spacing: 0.26em;
      color: #b7afa3;
      margin-top: 2px;
    }

    .slide-badge {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 10px 20px;
      border-radius: 9999px;
      border: 1px solid rgba(236, 208, 124, 0.30);
      background: rgba(236, 208, 124, 0.09);
      font-size: 13px;
      font-weight: 600;
      letter-spacing: 0.14em;
      color: #f6e0a0;
      text-transform: uppercase;
    }
    .kicker-dot {
      width: 8px;
      height: 8px;
      border-radius: 9999px;
      background: #f0c960;
      box-shadow: 0 0 10px #f0c960;
    }
    .badge-sep { opacity: 0.45; }
    .slide-num { color: #ffffff; font-variant-numeric: tabular-nums; }

    /* Main content */
    .slide-body {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 26px 0 22px;
      gap: 22px;
    }

    .eyebrow {
      font-size: 14px;
      font-weight: 600;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: #e8c264;
      margin-bottom: 10px;
    }
    .headline {
      font-family: "Cormorant Garamond", Georgia, serif;
      font-size: 54px;
      font-weight: 600;
      line-height: 1.06;
      color: #fffbf2;
      letter-spacing: -0.005em;
    }
    .headline-xl { font-size: 62px; line-height: 1.04; }
    .gold {
      font-style: italic;
      background: linear-gradient(125deg, #fff7df 0%, #f4d37b 45%, #cf982a 100%);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }
    .emerald {
      font-style: italic;
      color: #4ade80;
    }
    .subtitle {
      margin-top: 14px;
      font-size: 21px;
      line-height: 1.48;
      color: #d6d0c5;
      max-width: 900px;
    }
    .subtitle strong { color: #fffaf0; font-weight: 600; }

    /* Browser screenshot frame */
    .browser-window {
      border-radius: 24px;
      overflow: hidden;
      border: 1px solid rgba(255, 244, 214, 0.22);
      background: #09080e;
      box-shadow:
        0 26px 64px -18px rgba(0, 0, 0, 0.92),
        0 0 0 1px rgba(236, 208, 124, 0.12);
      display: flex;
      flex-direction: column;
    }
    .browser-gold {
      border-color: rgba(236, 208, 124, 0.45);
      box-shadow:
        0 26px 68px -16px rgba(0, 0, 0, 0.94),
        0 0 46px -14px rgba(230, 178, 56, 0.34);
    }
    .browser-chrome {
      height: 40px;
      padding: 0 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: linear-gradient(180deg, rgba(255, 248, 232, 0.08) 0%, rgba(16, 14, 22, 0.95) 100%);
      border-bottom: 1px solid rgba(255, 244, 214, 0.12);
      flex-shrink: 0;
    }
    .win-dots { display: inline-flex; gap: 7px; }
    .win-dots i { display: block; width: 10px; height: 10px; border-radius: 9999px; background: rgba(255, 244, 214, 0.28); }
    .win-dots i:first-child { background: #ef4444; opacity: 0.78; }
    .win-dots i:nth-child(2) { background: #f59e0b; opacity: 0.78; }
    .win-dots i:nth-child(3) { background: #10b981; opacity: 0.78; }
    .win-url {
      font-size: 13px;
      font-weight: 500;
      color: #c9c2b6;
      letter-spacing: 0.03em;
    }
    .win-pill {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      padding: 4px 11px;
      border-radius: 9999px;
      border: 1px solid rgba(236, 208, 124, 0.35);
      background: rgba(236, 208, 124, 0.12);
      color: #f6e0a0;
    }
    .pill-emerald {
      border-color: rgba(52, 211, 153, 0.45);
      background: rgba(16, 185, 129, 0.18);
      color: #a7f3d0;
    }

    .browser-viewport {
      width: 100%;
      overflow: hidden;
      background: #07060a;
      flex: 1;
    }
    .browser-hero { height: 550px; }
    .browser-tall { height: 610px; }
    .shot-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .shot-top { object-position: top center; }
    .shot-mid { object-position: 50% 42%; }

    /* Dual theme stack (Slide 6) */
    .dual-stack {
      display: flex;
      flex-direction: column;
      gap: 20px;
      flex: 1;
    }
    .browser-dual-top { height: 345px; }
    .browser-dual-bottom { height: 365px; }

    /* KPI Strip */
    .kpi-strip { display: grid; gap: 16px; }
    .kpi-3 { grid-template-columns: repeat(3, 1fr); }
    .kpi-card {
      padding: 20px 24px;
      border-radius: 22px;
      border: 1px solid rgba(236, 208, 124, 0.22);
      background: linear-gradient(160deg, rgba(255, 248, 232, 0.07) 0%, rgba(15, 12, 20, 0.70) 100%);
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .kpi-val {
      font-family: "Cormorant Garamond", Georgia, serif;
      font-size: 40px;
      font-weight: 700;
      line-height: 1;
      color: #f4d37b;
      font-variant-numeric: tabular-nums;
    }
    .kpi-lbl { font-size: 16px; font-weight: 500; color: #ddd7cc; }

    /* Callout Bar */
    .callout-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 18px;
      padding: 18px 24px;
      border-radius: 20px;
      border: 1px solid rgba(236, 208, 124, 0.24);
      background: linear-gradient(155deg, rgba(255, 248, 232, 0.065) 0%, rgba(16, 13, 22, 0.72) 100%);
    }
    .callout-item { display: flex; flex-direction: column; gap: 3px; }
    .callout-k { font-size: 11px; font-weight: 700; letter-spacing: 0.2em; color: #e8c264; }
    .callout-v { font-size: 18px; font-weight: 500; color: #f8f4ec; }
    .callout-pill {
      flex-shrink: 0;
      padding: 10px 18px;
      border-radius: 9999px;
      border: 1px solid rgba(236, 208, 124, 0.40);
      background: rgba(236, 208, 124, 0.14);
      color: #fff3cf;
      font-size: 15px;
      font-weight: 600;
    }

    /* Tags row */
    .tags-row { display: flex; flex-wrap: wrap; gap: 12px; }
    .tag-pill {
      padding: 11px 18px;
      border-radius: 9999px;
      border: 1px solid rgba(255, 244, 214, 0.18);
      background: rgba(255, 248, 232, 0.06);
      color: #f1ebe0;
      font-size: 16px;
      font-weight: 600;
    }
    .tag-gold {
      border-color: rgba(236, 208, 124, 0.45);
      background: rgba(236, 208, 124, 0.15);
      color: #fff3cf;
    }
    .tag-emerald {
      border-color: rgba(52, 211, 153, 0.45);
      background: rgba(16, 185, 129, 0.16);
      color: #a7f3d0;
    }

    /* Slide 7 Architecture Grid & CTA */
    .arch-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 20px;
    }
    .arch-card {
      padding: 26px 28px;
      border-radius: 24px;
      border: 1px solid rgba(236, 208, 124, 0.20);
      background: linear-gradient(155deg, rgba(255, 248, 232, 0.065) 0%, rgba(14, 12, 20, 0.72) 100%);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .arch-num {
      font-family: "Cormorant Garamond", Georgia, serif;
      font-size: 32px;
      font-style: italic;
      font-weight: 700;
      color: #e8c264;
      line-height: 1;
    }
    .arch-card h3 {
      font-family: "Cormorant Garamond", Georgia, serif;
      font-size: 30px;
      font-weight: 600;
      color: #fffaf0;
    }
    .arch-card p {
      font-size: 17px;
      line-height: 1.5;
      color: #d6d0c5;
    }
    .arch-card strong { color: #fffaf0; font-weight: 600; }

    .cta-box {
      padding: 28px 32px;
      border-radius: 26px;
      border: 1px solid rgba(236, 208, 124, 0.42);
      background: linear-gradient(140deg, rgba(230, 180, 62, 0.18) 0%, rgba(20, 15, 24, 0.85) 60%, rgba(120, 32, 68, 0.20) 100%);
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .cta-top { display: flex; align-items: center; gap: 22px; }
    .cta-medallion { width: 78px; height: 78px; border-radius: 9999px; flex-shrink: 0; }
    .cta-title {
      font-family: "Cormorant Garamond", Georgia, serif;
      font-size: 32px;
      font-weight: 600;
      color: #fffaf0;
      line-height: 1.12;
    }
    .cta-sub { font-size: 17px; line-height: 1.45; color: #e2dcd2; margin-top: 6px; }
    .cta-link-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-top: 16px;
      border-top: 1px solid rgba(236, 208, 124, 0.22);
    }
    .cta-url {
      font-size: 20px;
      font-weight: 700;
      color: #f6dc8d;
      letter-spacing: 0.02em;
    }
    .cta-badge {
      padding: 8px 16px;
      border-radius: 9999px;
      border: 1px solid rgba(255, 244, 214, 0.24);
      background: rgba(255, 248, 232, 0.08);
      font-size: 14px;
      font-weight: 600;
      color: #f8f4ec;
    }

    /* Footer */
    .bottom-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-top: 18px;
      border-top: 1px solid rgba(236, 208, 124, 0.14);
    }
    .progress-dots { display: flex; align-items: center; gap: 8px; }
    .dot {
      width: 10px;
      height: 10px;
      border-radius: 9999px;
      background: rgba(255, 244, 214, 0.22);
    }
    .dot-active {
      width: 34px;
      background: linear-gradient(90deg, #f4d37b, #c98f22);
      box-shadow: 0 0 12px rgba(236, 208, 124, 0.65);
    }
    .footer-right {
      font-size: 15px;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #ecd07c;
    }
  </style>
</head>
<body>
  ${slides.join("\n")}
</body>
</html>`;

fs.writeFileSync(HTML_PATH, html, "utf-8");
console.log("Wrote HTML deck:", HTML_PATH);

// Render both 7 individual 1080x1350 PNG slides AND multi-page LinkedIn PDF via headless Chrome CDP
const chrome = spawn(
  CHROME_BIN,
  [
    "--headless=new",
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${USER_DATA_DIR}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-gpu-sandbox",
    "--window-size=1080,1350",
    "--hide-scrollbars",
    "about:blank",
  ],
  { stdio: "ignore" }
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForChrome() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      if (res.ok) {
        const list = await res.json();
        const page = list.find((t) => t.type === "page");
        if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
      }
    } catch {}
    await sleep(250);
  }
  throw new Error("Chrome CDP did not start in time");
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve);
      this.ws.addEventListener("error", reject);
    });
    this.ws.addEventListener("message", (evt) => {
      const msg = JSON.parse(evt.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }
  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const res = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    return res.result?.value;
  }
  async close() {
    this.ws.close();
  }
}

try {
  const wsUrl = await waitForChrome();
  const cdp = new CDPClient(wsUrl);
  await cdp.send("Page.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 1080,
    height: 1350,
    deviceScaleFactor: 2,
    mobile: false,
  });

  await cdp.send("Page.navigate", { url: `file://${HTML_PATH}` });
  await sleep(1600);
  await cdp.eval(`document.fonts ? document.fonts.ready : Promise.resolve()`);
  await sleep(400);

  // 1. Capture each of the 7 slides as crisp 1080x1350 JPEG (high quality, lightweight for git & social)
  for (let i = 1; i <= 7; i++) {
    const y = (i - 1) * 1350;
    const { data } = await cdp.send("Page.captureScreenshot", {
      format: "jpeg",
      quality: 92,
      fromSurface: true,
      captureBeyondViewport: true,
      clip: { x: 0, y, width: 1080, height: 1350, scale: 1 },
    });
    const outSlide = path.join(SLIDES_DIR, `slide-0${i}.jpg`);
    const buf = Buffer.from(data, "base64");
    fs.writeFileSync(outSlide, buf);
    console.log(`Rendered slide-0${i}.jpg (${Math.round(buf.length / 1024)} KB)`);
  }

  await cdp.close();

  // 2. Assemble crisp 7-page 2160x2700px (144 DPI -> 1080x1350 pt) LinkedIn PDF via Pillow
  const pyBin = fs.existsSync(path.join(REPO_ROOT, ".venv/bin/python"))
    ? path.join(REPO_ROOT, ".venv/bin/python")
    : "python3";
  execFileSync(
    pyBin,
    [
      "-c",
      `from PIL import Image; from pathlib import Path; d = Path(${JSON.stringify(SLIDES_DIR)}); imgs = [Image.open(d / f"slide-0{i}.jpg").convert("RGB") for i in range(1, 8)]; imgs[0].save(${JSON.stringify(PDF_PATH)}, save_all=True, append_images=imgs[1:], resolution=144.0)`,
    ],
    { stdio: "inherit" }
  );
  const pdfSize = (fs.statSync(PDF_PATH).size / 1024 / 1024).toFixed(2);
  console.log(`Exported LinkedIn PDF: ${PDF_PATH} (${pdfSize} MB)`);
} finally {
  chrome.kill("SIGTERM");
}
