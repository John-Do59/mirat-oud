import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");
const require = createRequire(path.join(REPO_ROOT, "services/web/package.json"));
const { chromium } = require("playwright");

const SHOTS_DIR = path.join(__dirname, "screenshots");
const LINKEDIN_DIR = path.join(__dirname, "linkedin-v2");
const LINKEDIN_SLIDES = path.join(LINKEDIN_DIR, "slides");
const LINKEDIN_PDF = path.join(LINKEDIN_DIR, "Mirat_Oud_LinkedIn_Carousel_V2.pdf");

const INSTAGRAM_DIR = path.join(__dirname, "instagram-v2");
const INSTAGRAM_SLIDES = path.join(INSTAGRAM_DIR, "slides");

fs.mkdirSync(LINKEDIN_SLIDES, { recursive: true });
fs.mkdirSync(INSTAGRAM_SLIDES, { recursive: true });

function dataUri(filePath, mime = "image/jpeg") {
  const buf = fs.readFileSync(filePath);
  return `data:${mime};base64,${buf.toString("base64")}`;
}

const medallionUri = dataUri(
  path.join(REPO_ROOT, "services/web/public/brand/mirat-oud-medallion-256.webp"),
  "image/webp"
);
const heroBannerUri = dataUri(
  path.join(REPO_ROOT, "services/web/public/brand/hero-mirror-banner.webp"),
  "image/webp"
);
const oudMacroUri = dataUri(
  path.join(REPO_ROOT, "services/web/public/brand/family-amber-oriental.webp"),
  "image/webp"
);

const shotHomeDark = dataUri(path.join(SHOTS_DIR, "01_home_dark.jpg"));
const shotAlthairAlt = dataUri(path.join(SHOTS_DIR, "02_althair_alternatives.jpg"));
const shotKhamrahPyra = dataUri(path.join(SHOTS_DIR, "03_khamrah_pyramid_pubchem.jpg"));
const shotKhamrahShap = dataUri(path.join(SHOTS_DIR, "04_khamrah_shap.jpg"));
const shotHomeLight = dataUri(path.join(SHOTS_DIR, "05_home_light.jpg"));
const shotEnIntl = dataUri(path.join(SHOTS_DIR, "06_en_international.jpg"));
const shotMaisonLattafa = dataUri(path.join(SHOTS_DIR, "07_maison_lattafa.jpg"));

const SHARED_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600&family=Jost:wght@400;500;600;700&display=swap');

  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1080px;
    background: #06080f;
    color: #f8f4ec;
    font-family: "Jost", -apple-system, BlinkMacSystemFont, sans-serif;
    -webkit-font-smoothing: antialiased;
  }

  .slide {
    position: relative;
    width: 1080px;
    height: 1350px;
    overflow: hidden;
    background:
      radial-gradient(circle at 14% 10%, rgba(217, 119, 6, 0.22) 0%, transparent 45%),
      radial-gradient(circle at 86% 86%, rgba(180, 83, 9, 0.20) 0%, transparent 48%),
      linear-gradient(165deg, #070a13 0%, #0b0e19 52%, #07080f 100%);
    page-break-after: always;
  }

  .orb { position: absolute; border-radius: 9999px; pointer-events: none; filter: blur(90px); opacity: 0.26; }
  .orb-1 { width: 520px; height: 520px; top: -180px; left: -120px; background: #d97706; }
  .orb-2 { width: 460px; height: 460px; bottom: -170px; right: -110px; background: #92400e; }

  .frame {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    width: 100%;
    height: 100%;
    padding: 46px 52px 42px;
  }

  .top-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 18px;
    border-bottom: 1px solid rgba(236, 208, 124, 0.16);
  }
  .brand-lockup { display: flex; align-items: center; gap: 14px; }
  .brand-logo { width: 52px; height: 52px; border-radius: 9999px; object-fit: contain; }
  .brand-names { display: flex; align-items: baseline; gap: 10px; }
  .brand-latin { font-family: "Cormorant Garamond", Georgia, serif; font-size: 28px; font-weight: 600; color: #fffaf0; }
  .brand-latin em { font-style: italic; color: #f4d37b; }
  .brand-arabic { font-family: "Amiri", serif; font-size: 24px; color: #ecd07c; }
  .brand-sub { display: block; font-size: 10px; letter-spacing: 0.26em; color: #a8a092; margin-top: 2px; }

  .slide-badge {
    display: inline-flex; align-items: center; gap: 10px;
    padding: 9px 18px; border-radius: 9999px;
    border: 1px solid rgba(236, 208, 124, 0.28);
    background: rgba(255, 248, 232, 0.05);
    font-size: 13px; font-weight: 600; letter-spacing: 0.12em; color: #f6e7c1;
  }
  .kicker-dot { width: 8px; height: 8px; border-radius: 9999px; background: #f4c653; box-shadow: 0 0 10px #f4c653; }
  .badge-sep { opacity: 0.45; }
  .slide-num { color: #f4d37b; }

  .slide-body {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 24px;
    padding: 20px 0;
  }

  .eyebrow {
    font-size: 13px; font-weight: 700; letter-spacing: 0.22em;
    text-transform: uppercase; color: #f4c653; margin-bottom: 8px;
  }
  .headline {
    font-family: "Cormorant Garamond", Georgia, serif;
    font-size: 54px; font-weight: 600; line-height: 1.04; color: #fffdf7;
  }
  .headline-xl { font-size: 62px; }
  .gold {
    font-style: italic;
    background: linear-gradient(95deg, #fde68a 0%, #f59e0b 52%, #fef3c7 100%);
    -webkit-background-clip: text; -webkit-text-fill-color: transparent;
  }
  .subtitle {
    margin-top: 12px; font-size: 20px; line-height: 1.44; color: #d6cfc3; max-width: 940px;
  }
  .subtitle strong { color: #fffaf0; font-weight: 600; }

  .browser-window {
    border-radius: 26px;
    border: 1px solid rgba(236, 208, 124, 0.28);
    background: rgba(12, 16, 28, 0.88);
    overflow: hidden;
    box-shadow: 0 28px 70px -18px rgba(0, 0, 0, 0.92), inset 0 1px 0 rgba(255, 248, 220, 0.16);
  }
  .browser-chrome {
    display: flex; align-items: center; justify-content: space-between;
    padding: 12px 18px;
    background: rgba(255, 255, 255, 0.04);
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  }
  .win-dots { display: flex; gap: 7px; }
  .win-dots i { width: 10px; height: 10px; border-radius: 9999px; background: rgba(255,255,255,0.22); display: block; }
  .win-dots i:first-child { background: #f87171; }
  .win-dots i:nth-child(2) { background: #fbbf24; }
  .win-dots i:nth-child(3) { background: #34d399; }
  .win-url { font-size: 13px; color: #cbd5e1; letter-spacing: 0.03em; }
  .win-pill {
    padding: 4px 12px; border-radius: 9999px;
    border: 1px solid rgba(52, 211, 153, 0.4); background: rgba(16, 185, 129, 0.14);
    font-size: 11px; font-weight: 700; letter-spacing: 0.1em; color: #a7f3d0;
  }
  .browser-viewport { width: 100%; overflow: hidden; background: #07090f; }
  .browser-hero .browser-viewport { height: 520px; }
  .browser-tall .browser-viewport { height: 615px; }
  .browser-dual .browser-viewport { height: 325px; }
  .shot-img { width: 100%; height: 100%; object-fit: cover; object-position: top center; display: block; }
  .shot-crop-n { width: 104%; height: 104%; margin-left: -2%; object-fit: cover; object-position: top center; display: block; }

  .kpi-strip { display: grid; gap: 16px; }
  .kpi-3 { grid-template-columns: repeat(3, 1fr); }
  .kpi-4 { grid-template-columns: repeat(4, 1fr); }
  .kpi-card {
    padding: 18px 20px; border-radius: 20px;
    border: 1px solid rgba(236, 208, 124, 0.22);
    background: rgba(255, 248, 232, 0.045);
  }
  .kpi-val {
    display: block; font-family: "Cormorant Garamond", Georgia, serif;
    font-size: 40px; font-weight: 700; line-height: 1; color: #f6dc8d;
  }
  .kpi-lbl { display: block; margin-top: 6px; font-size: 14px; font-weight: 600; color: #f4efe6; }
  .kpi-sub { display: block; margin-top: 2px; font-size: 12px; color: #a8a092; }

  .callout-bar {
    display: flex; align-items: center; justify-content: space-between; gap: 18px;
    padding: 16px 22px; border-radius: 20px;
    border: 1px solid rgba(236, 208, 124, 0.24);
    background: rgba(245, 158, 11, 0.08);
  }
  .callout-k { display: block; font-size: 11px; font-weight: 700; letter-spacing: 0.18em; color: #f4c653; }
  .callout-v { display: block; margin-top: 3px; font-size: 17px; font-weight: 600; color: #fffaf0; }
  .callout-pill {
    padding: 9px 16px; border-radius: 9999px; white-space: nowrap;
    border: 1px solid rgba(52, 211, 153, 0.42); background: rgba(16, 185, 129, 0.16);
    font-size: 13px; font-weight: 700; color: #a7f3d0;
  }

  .glass-box {
    padding: 26px 28px; border-radius: 26px;
    border: 1px solid rgba(236, 208, 124, 0.26);
    background: linear-gradient(155deg, rgba(255, 248, 230, 0.065), rgba(11, 15, 28, 0.88));
    box-shadow: 0 24px 60px -18px rgba(0,0,0,0.85);
  }
  .layering-grid { display: grid; grid-template-columns: 1fr 220px 1fr; gap: 18px; align-items: center; }
  .bottle-box {
    padding: 20px; border-radius: 22px;
    border: 1px solid rgba(255, 248, 232, 0.14);
    background: rgba(255, 255, 255, 0.035);
    text-align: center;
  }
  .role-tag {
    display: inline-block; padding: 5px 12px; border-radius: 9999px;
    font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase;
    border: 1px solid rgba(244, 198, 83, 0.4); background: rgba(245, 158, 11, 0.16); color: #fde68a;
  }
  .bottle-brand { margin-top: 14px; font-size: 12px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: #f4c653; }
  .bottle-name { margin-top: 6px; font-family: "Cormorant Garamond", Georgia, serif; font-size: 32px; font-weight: 600; color: #fffaf0; line-height: 1.08; }
  .bottle-meta { margin-top: 8px; font-size: 14px; color: #cbd5e1; }

  .harmony-ring {
    width: 196px; height: 196px; margin: 0 auto; border-radius: 9999px;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    background: radial-gradient(circle, rgba(16, 185, 129, 0.18) 0%, rgba(8, 12, 22, 0.92) 72%);
    border: 4px solid #34d399;
    box-shadow: 0 0 36px rgba(52, 211, 153, 0.35);
  }
  .harmony-val { font-size: 46px; font-weight: 700; color: #ecfdf5; line-height: 1; }
  .harmony-lbl { margin-top: 6px; font-size: 12px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #6ee7b7; }

  .chip-row { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
  .chip {
    padding: 8px 14px; border-radius: 9999px;
    border: 1px solid rgba(236, 208, 124, 0.32); background: rgba(245, 158, 11, 0.12);
    font-size: 14px; font-weight: 600; color: #fef3c7;
  }
  .chip-emerald {
    border-color: rgba(52, 211, 153, 0.4); background: rgba(16, 185, 129, 0.14); color: #a7f3d0;
  }

  .arch-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
  .arch-card {
    padding: 20px 22px; border-radius: 20px;
    border: 1px solid rgba(236, 208, 124, 0.22);
    background: rgba(255, 248, 232, 0.04);
  }
  .arch-k { font-size: 11px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: #f4c653; }
  .arch-t { margin-top: 6px; font-family: "Cormorant Garamond", Georgia, serif; font-size: 28px; font-weight: 600; color: #fffaf0; }
  .arch-d { margin-top: 6px; font-size: 15px; line-height: 1.45; color: #d6cfc3; }

  .cta-card {
    padding: 24px 28px; border-radius: 24px;
    border: 1px solid rgba(244, 198, 83, 0.45);
    background: linear-gradient(135deg, rgba(245, 158, 11, 0.16), rgba(14, 18, 32, 0.92));
    display: flex; flex-direction: column; gap: 16px;
  }
  .cta-top { display: flex; align-items: center; gap: 20px; }
  .cta-medallion { width: 76px; height: 76px; border-radius: 9999px; flex-shrink: 0; }
  .cta-title { font-family: "Cormorant Garamond", Georgia, serif; font-size: 32px; font-weight: 600; color: #fffaf0; line-height: 1.1; }
  .cta-sub { margin-top: 5px; font-size: 16px; line-height: 1.42; color: #e2dcd2; }
  .cta-link-row {
    display: flex; align-items: center; justify-content: space-between;
    padding-top: 14px; border-top: 1px solid rgba(236, 208, 124, 0.24);
  }
  .cta-url { font-size: 22px; font-weight: 700; color: #f6dc8d; letter-spacing: 0.02em; }
  .cta-badge {
    padding: 8px 16px; border-radius: 9999px;
    border: 1px solid rgba(255, 244, 214, 0.25); background: rgba(255, 248, 232, 0.08);
    font-size: 14px; font-weight: 600; color: #f8f4ec;
  }

  /* Instagram full-bleed cover helpers */
  .insta-cover-bg {
    position: absolute; inset: 0; width: 100%; height: 100%;
    object-fit: cover; object-position: left center; opacity: 0.82;
  }
  .insta-cover-veil {
    position: absolute; inset: 0;
    background: linear-gradient(180deg, rgba(6,8,15,0.45) 0%, rgba(6,8,15,0.35) 38%, rgba(6,8,15,0.92) 76%, #06080f 100%);
  }
  .pain-list { display: flex; flex-direction: column; gap: 16px; }
  .pain-item {
    display: flex; align-items: flex-start; gap: 18px;
    padding: 22px 24px; border-radius: 22px;
    border: 1px solid rgba(236, 208, 124, 0.22);
    background: rgba(255, 248, 232, 0.045);
  }
  .pain-num {
    width: 44px; height: 44px; border-radius: 9999px; flex-shrink: 0;
    display: flex; align-items: center; justify-content: center;
    font-family: "Cormorant Garamond", Georgia, serif; font-size: 24px; font-weight: 700;
    color: #fde68a; border: 1px solid rgba(244, 198, 83, 0.45); background: rgba(245, 158, 11, 0.14);
  }
  .pain-title { font-family: "Cormorant Garamond", Georgia, serif; font-size: 30px; font-weight: 600; color: #fffaf0; line-height: 1.12; }
  .pain-desc { margin-top: 5px; font-size: 17px; line-height: 1.45; color: #d6cfc3; }

  .bottom-bar {
    display: flex; align-items: center; justify-content: space-between;
    padding-top: 16px; border-top: 1px solid rgba(236, 208, 124, 0.14);
  }
  .progress-dots { display: flex; align-items: center; gap: 8px; }
  .dot { width: 10px; height: 10px; border-radius: 9999px; background: rgba(255, 244, 214, 0.22); }
  .dot-active { width: 34px; background: linear-gradient(90deg, #f4d37b, #c98f22); box-shadow: 0 0 12px rgba(236, 208, 124, 0.65); }
  .footer-right { font-size: 14px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: #ecd07c; }
`;

function slideShell(num, total, kicker, contentHtml, footerRight = "Glissez →", extraBg = "") {
  const numStr = String(num).padStart(2, "0");
  const totStr = String(total).padStart(2, "0");
  const dots = Array.from({ length: total }, (_, i) =>
    `<span class="dot ${i + 1 === num ? "dot-active" : ""}"></span>`
  ).join("");

  return `
  <section class="slide" data-slide="${num}">
    ${extraBg || `<div class="orb orb-1"></div><div class="orb orb-2"></div>`}
    <div class="frame">
      <header class="top-bar">
        <div class="brand-lockup">
          <img src="${medallionUri}" alt="Mir'at Oud" class="brand-logo" />
          <div>
            <div class="brand-names">
              <span class="brand-latin">Mir&apos;at <em>Oud</em></span>
              <span class="brand-arabic" lang="ar" dir="rtl">مِرْآة العُود</span>
            </div>
            <span class="brand-sub">MIRATOUD.COM • BY MORY AI LABS</span>
          </div>
        </div>
        <div class="slide-badge">
          <span class="kicker-dot"></span>
          <span>${kicker}</span>
          <span class="badge-sep">•</span>
          <span class="slide-num">${numStr} / ${totStr}</span>
        </div>
      </header>
      <main class="slide-body">${contentHtml}</main>
      <footer class="bottom-bar">
        <div class="progress-dots">${dots}</div>
        <div class="footer-right">${footerRight}</div>
      </footer>
    </div>
  </section>`;
}

// ============================================================================
// PACK 1 — LINKEDIN V2 (Brand-Safe, 3 AI Engines, FR/EN, Open Data, MLOps)
// ============================================================================
const linkedinSlides = [
  slideShell(
    1, 7, "PRODUIT IA · PARFUMERIE ORIENTALE",
    `
      <div>
        <p class="eyebrow">MIR'AT OUD • INTELLIGENCE OLFACTIVE</p>
        <h1 class="headline headline-xl">
          Choisir un parfum oriental sans acheter à l&apos;aveugle, <span class="gold">guidé par l&apos;IA</span>.
        </h1>
        <p class="subtitle">
          Retour en images réelles sur <strong>Mir&apos;at Oud</strong> (<strong>miratoud.com</strong>) : 3 moteurs IA complémentaires pour comparer l&apos;ADN olfactif, expliquer la tenue note par note et simuler le layering oriental.
        </p>
      </div>
      <div class="browser-window browser-hero">
        <div class="browser-chrome">
          <span class="win-dots"><i></i><i></i><i></i></span>
          <span class="win-url">miratoud.com — Intelligence Olfactive · FR | EN</span>
          <span class="win-pill">LIVE</span>
        </div>
        <div class="browser-viewport">
          <img src="${shotHomeDark}" alt="Accueil Mir'at Oud Dark Mode" class="shot-crop-n" />
        </div>
      </div>
      <div class="kpi-strip kpi-3">
        <div class="kpi-card"><span class="kpi-val">140 237</span><span class="kpi-lbl">Fragrances analysées</span><span class="kpi-sub">71 maisons orientales</span></div>
        <div class="kpi-card"><span class="kpi-val">3 Moteurs</span><span class="kpi-lbl">IA Explicable</span><span class="kpi-sub">Affinité · Tenue · Layering</span></div>
        <div class="kpi-card"><span class="kpi-val">FR / EN</span><span class="kpi-lbl">SEO International</span><span class="kpi-sub">hreflang + données natives</span></div>
      </div>
    `,
    "Swipez pour découvrir les 3 moteurs →"
  ),

  slideShell(
    2, 7, "MOTEUR 01 · AFFINITÉ OLFACTIVE",
    `
      <div>
        <p class="eyebrow">LEARNING-TO-RANK • 7 743 CANDIDATS ORIENTAUX</p>
        <h2 class="headline">
          Althaïr → <span class="gold">Liquid Brun</span> : l&apos;alternative orientale fidèle classée en <span class="gold">&lt; 5 ms</span>.
        </h2>
        <p class="subtitle">
          Notre architecture en deux étapes (<em>TF-IDF cosinus + reranker LightGBM</em>) compare accords, pyramide de notes et concentration — avec écart de tenue et de sillage face à la référence.
        </p>
      </div>
      <div class="browser-window browser-tall">
        <div class="browser-chrome">
          <span class="win-dots"><i></i><i></i><i></i></span>
          <span class="win-url">miratoud.com/parfum/84109 — Alternatives Orientales</span>
          <span class="win-pill">P@1 ×2,04 vs baseline</span>
        </div>
        <div class="browser-viewport">
          <img src="${shotAlthairAlt}" alt="Champion Oriental Liquid Brun sur Mir'at Oud" class="shot-img" />
        </div>
      </div>
      <div class="callout-bar">
        <div>
          <span class="callout-k">BENCHMARK ZERO-TOUCH (180 PAIRES EXPERTES)</span>
          <span class="callout-v">HitRate@10 = 67,2 % • Filtrage par Extrait, EDP Intense, Élixir &amp; Attar</span>
        </div>
        <span class="callout-pill">Alternative fidèle</span>
      </div>
    `
  ),

  slideShell(
    3, 7, "MOTEUR 02 · PYRAMIDE & CHIMIE",
    `
      <div>
        <p class="eyebrow">GUIDE DE PORT &amp; SIGNATURE MOLÉCULAIRE PUBCHEM (NIH)</p>
        <h2 class="headline">
          De la note de tête aux <span class="gold">molécules aromatiques</span> réelles.
        </h2>
        <p class="subtitle">
          Pour chaque fragrance : chronologie d&apos;évolution sur peau, profil saisonnier Jour/Nuit et propriétés physico-chimiques réelles (<em>masse molaire, XLogP, volatilité</em>) via l&apos;API publique <strong>PubChem NIH</strong>.
        </p>
      </div>
      <div class="browser-window browser-tall">
        <div class="browser-chrome">
          <span class="win-dots"><i></i><i></i><i></i></span>
          <span class="win-url">miratoud.com/parfum/75805 — Lattafa Khamrah</span>
          <span class="win-pill">PubChem NIH • Live</span>
        </div>
        <div class="browser-viewport">
          <img src="${shotKhamrahPyra}" alt="Pyramide et guide de port Khamrah" class="shot-img" />
        </div>
      </div>
      <div class="callout-bar">
        <div>
          <span class="callout-k">DATA GOVERNANCE • ZÉRO SCRAPING ILLICITE</span>
          <span class="callout-v">PubChem NIH + Frankfurter BCE + Scento CC BY 4.0 unifiés en DuckDB Gold</span>
        </div>
        <span class="callout-pill">45 molécules clés</span>
      </div>
    `
  ),

  slideShell(
    4, 7, "MOTEUR 02 · EXPLICABILITÉ IA",
    `
      <div>
        <p class="eyebrow">CATBOOST + TREESHAP • ZÉRO BOÎTE NOIRE</p>
        <h2 class="headline">
          Chaque note <span class="gold">explique</span> la tenue et le sillage prédits.
        </h2>
        <p class="subtitle">
          Plutôt qu&apos;un score opaque, <strong>TreeSHAP</strong> quantifie en clair quels ingrédients tirent la persistance vers le haut (vanille, résines, bois d&apos;oud) ou l&apos;allègent (agrumes volatils).
        </p>
      </div>
      <div class="browser-window browser-tall">
        <div class="browser-chrome">
          <span class="win-dots"><i></i><i></i><i></i></span>
          <span class="win-url">miratoud.com/parfum/75805 — Analyse Prédictive IA</span>
          <span class="win-pill">MAE ≈ 0,27 / 5</span>
        </div>
        <div class="browser-viewport">
          <img src="${shotKhamrahShap}" alt="Explicabilité TreeSHAP CatBoost sur Mir'at Oud" class="shot-img" />
        </div>
      </div>
      <div class="callout-bar">
        <div>
          <span class="callout-k">PERFORMANCE EN PRODUCTION</span>
          <span class="callout-v">Spearman = 0,74 sur la tenue • Top-2 Saison : 86,9 % • Jour/Nuit : 82,4 %</span>
        </div>
        <span class="callout-pill">100 % Explicable</span>
      </div>
    `
  ),

  slideShell(
    5, 7, "MOTEUR 03 · LAYERING ORIENTAL",
    `
      <div>
        <p class="eyebrow">SIMULATEUR DE LAYERING • NPMI LISSÉ + CONTREFACTUEL SHAP</p>
        <h2 class="headline">
          Modéliser l&apos;art du <span class="gold">Layering Oriental</span> par la donnée.
        </h2>
        <p class="subtitle">
          Associez une huile concentrée (<em>attar</em>) ou un extrait avec une eau de parfum : l&apos;IA calcule l&apos;harmonie sur <strong>7 559 partenaires</strong>, détecte les notes ponts et recommande l&apos;ordre d&apos;application physique.
        </p>
      </div>

      <div class="glass-box">
        <div class="layering-grid">
          <div class="bottle-box">
            <span class="role-tag">1. Base Peau · Attar</span>
            <p class="bottle-brand">AJMAL</p>
            <p class="bottle-name">Dahn Al Oudh Atheer</p>
            <p class="bottle-meta">Huile concentrée • Ambré &amp; Oud</p>
          </div>

          <div style="text-align:center;">
            <div class="harmony-ring">
              <span class="harmony-val">89,1%</span>
              <span class="harmony-lbl">Accord Royal</span>
            </div>
          </div>

          <div class="bottle-box">
            <span class="role-tag">2. Voile Supérieur · EDP</span>
            <p class="bottle-brand">LATTAFA PERFUMES</p>
            <p class="bottle-name">Bade&apos;e Al Oud Oud for Glory</p>
            <p class="bottle-meta">Eau de Parfum • Sillage affirmé</p>
          </div>
        </div>

        <div class="chip-row" style="margin-top:24px;">
          <span class="chip chip-emerald">Synergie clé : Bois d&apos;Oud × Safran</span>
          <span class="chip">Notes Ponts : Bois d&apos;Oud • Épices Chaudes</span>
          <span class="chip">7 559 partenaires scannés</span>
        </div>
      </div>

      <div class="glass-box" style="padding: 18px 24px;">
        <p class="callout-k">AUTRE DUO VÉRIFIÉ PAR LE MOTEUR (COLD-START V1 • ROC-AUC 0,665)</p>
        <p class="callout-v" style="margin-top:6px;">
          Lattafa <strong>Khamrah</strong> × North Stag <strong>Neuf IX77 (Extrait)</strong> → <span style="color:#6ee7b7;">86,4 % Accord Royal</span> • Notes Ponts : Benjoin, Fève Tonka, Vanille
        </p>
      </div>
    `
  ),

  slideShell(
    6, 7, "INTERNATIONAL & DESIGN",
    `
      <div>
        <p class="eyebrow">NEXT.JS 15 • NEXT-INTL • DUAL-THEME LIQUID GLASS</p>
        <h2 class="headline">
          Pensé dès le jour 1 pour l&apos;<span class="gold">international</span> (FR / EN).
        </h2>
        <p class="subtitle">
          Bascule <strong>FR | EN</strong> instantanée, balises <code>hreflang</code> automatiques, sitemap bilingue, données natives anglaises DuckDB et double thème <em>Obsidienne / Ivoire Haussmannien</em>.
        </p>
      </div>

      <div style="display:grid; grid-template-columns:1fr; gap:18px;">
        <div class="browser-window browser-dual">
          <div class="browser-chrome">
            <span class="win-dots"><i></i><i></i><i></i></span>
            <span class="win-url">miratoud.com/en/parfum/53641 — Version Internationale EN</span>
            <span class="win-pill">hreflang fr · en · x-default</span>
          </div>
          <div class="browser-viewport">
            <img src="${shotEnIntl}" alt="Version anglaise Oud for Greatness sur Mir'at Oud" class="shot-crop-n" />
          </div>
        </div>

        <div class="browser-window browser-dual">
          <div class="browser-chrome">
            <span class="win-dots"><i></i><i></i><i></i></span>
            <span class="win-url">miratoud.com — Mode Clair Ivoire Haussmannien</span>
            <span class="win-pill">Dual-Theme WCAG AA</span>
          </div>
          <div class="browser-viewport">
            <img src="${shotHomeLight}" alt="Mode Clair Ivoire Haussmannien Mir'at Oud" class="shot-img" />
          </div>
        </div>
      </div>
    `
  ),

  slideShell(
    7, 7, "ARCHITECTURE & CONTACT",
    `
      <div>
        <p class="eyebrow">SOUS LE CAPOT • ENGINEERING &amp; MLOPS</p>
        <h2 class="headline">
          Une stack conçue pour la <span class="gold">production</span> et la transparence.
        </h2>
      </div>

      <div class="arch-grid">
        <div class="arch-card">
          <span class="arch-k">DATA &amp; MEDALLION</span>
          <h3 class="arch-t">DuckDB + Open Data</h3>
          <p class="arch-d">Pipeline Bronze → Silver → Gold automatisé (PubChem NIH, Frankfurter BCE, Scento CC BY 4.0) sans scraping illicite.</p>
        </div>
        <div class="arch-card">
          <span class="arch-k">BACKEND MICROSERVICES</span>
          <h3 class="arch-t">FastAPI + ML Service</h3>
          <p class="arch-d">Séparation catalogue / inférence ML, cache Redis, auth JWT Supabase EU (Paris) et conformité RGPD complète.</p>
        </div>
        <div class="arch-card">
          <span class="arch-k">FRONTEND &amp; SEO</span>
          <h3 class="arch-t">Next.js 15 App Router</h3>
          <p class="arch-d">Pages SSR thématiques (/maisons, /familles), JSON-LD Product / FAQPage / BreadcrumbList et bilingue FR/EN.</p>
        </div>
        <div class="arch-card">
          <span class="arch-k">QUALITÉ &amp; CI/CD</span>
          <h3 class="arch-t">GitHub Actions + Trivy</h3>
          <p class="arch-d">6 gates CI obligatoires, Playwright E2E Desktop &amp; Mobile, scan CVE Trivy bloquant et monitoring Prometheus/Grafana.</p>
        </div>
      </div>

      <div class="cta-card">
        <div class="cta-top">
          <img src="${medallionUri}" alt="Mir'at Oud" class="cta-medallion" />
          <div>
            <h3 class="cta-title">Envie de découvrir le projet ou d&apos;échanger ?</h3>
            <p class="cta-sub">
              Projet développé dans le cadre du titre <strong>RNCP Niveau 6 Développeur IA</strong> — ouvert aux retours produit, échanges Tech/MLOps et partenariats maisons orientales.
            </p>
          </div>
        </div>
        <div class="cta-link-row">
          <span class="cta-url">miratoud.com • github.com/John-Do59/mirat-oud</span>
          <span class="cta-badge">Commentez votre parfum ↓</span>
        </div>
      </div>
    `,
    "Enregistrez & partagez ✦"
  ),
];

// ============================================================================
// PACK 2 — INSTAGRAM V2 (Luxe Editorial, Zero ML Jargon, Zero "Dupe/Clone")
// ============================================================================
const instagramSlides = [
  slideShell(
    1, 7, "BIENVENUE",
    `
      <div style="margin-top:auto; padding-bottom: 24px;">
        <span lang="ar" dir="rtl" style="font-family:'Amiri',serif; font-size:76px; color:#f4d37b; display:inline-block; line-height:1.1; text-shadow:0 8px 30px rgba(0,0,0,0.9);">
          مِرْآة العُود
        </span>
        <h1 class="headline headline-xl" style="font-size:66px; margin-top:8px; text-shadow:0 8px 32px rgba(0,0,0,0.9);">
          Choisir un parfum oriental <span class="gold">sans jamais se tromper</span>.
        </h1>
        <p class="subtitle" style="font-size:22px; color:#f4efe6; text-shadow:0 4px 18px rgba(0,0,0,0.9);">
          Votre miroir olfactif pour explorer <strong>140 237 fragrances</strong>, comparer les maisons du Golfe, estimer la vraie tenue et maîtriser l&apos;art du layering.
        </p>
        <div class="chip-row" style="margin-top:24px;">
          <span class="chip">71 Maisons Orientales</span>
          <span class="chip">Guide Tenue &amp; Saisons</span>
          <span class="chip">Layering Oriental</span>
          <span class="chip chip-emerald">miratoud.com</span>
        </div>
      </div>
    `,
    "Glissez pour entrer dans l'univers →",
    `<img src="${heroBannerUri}" alt="Mir'at Oud" class="insta-cover-bg" /><div class="insta-cover-veil"></div>`
  ),

  slideShell(
    2, 7, "LE CONSTAT",
    `
      <div>
        <p class="eyebrow">POURQUOI MIR'AT OUD EXISTE</p>
        <h2 class="headline headline-xl">
          Plus de <span class="gold">7 800 parfums orientaux</span>.<br/>Impossible de tout sentir avant d&apos;acheter.
        </h2>
        <p class="subtitle">
          Entre les sorties de Dubaï chaque semaine et les avis contradictoires sur les réseaux, commander un flacon devient vite une loterie.
        </p>
      </div>

      <div class="pain-list">
        <div class="pain-item">
          <div class="pain-num">1</div>
          <div>
            <h3 class="pain-title">Trouver le bon profil olfactif</h3>
            <p class="pain-desc">Quelle maison orientale partage vraiment les mêmes notes de vanille, de safran ou de bois d&apos;oud que votre parfum préféré ?</p>
          </div>
        </div>
        <div class="pain-item">
          <div class="pain-num">2</div>
          <div>
            <h3 class="pain-title">Éviter les déceptions de tenue</h3>
            <p class="pain-desc">Savoir avant de commander si le parfum tiendra 4 heures ou toute la soirée — et s&apos;il est taillé pour l&apos;hiver ou l&apos;été.</p>
          </div>
        </div>
        <div class="pain-item">
          <div class="pain-num">3</div>
          <div>
            <h3 class="pain-title">Oser le layering sans fausse note</h3>
            <p class="pain-desc">Associer une huile (attar) et une eau de parfum pour créer un sillage unique, sans saturer ni gâcher l&apos;équilibre.</p>
          </div>
        </div>
      </div>
    `
  ),

  slideShell(
    3, 7, "AFFINITÉ OLFACTIVE",
    `
      <div>
        <p class="eyebrow">PILIER 01 • PROXIMITÉ OLFACTIVE</p>
        <h2 class="headline">
          Trouvez l&apos;<span class="gold">alternative orientale</span> la plus fidèle à votre signature.
        </h2>
        <p class="subtitle">
          Entrez un parfum que vous aimez : <strong>Mir&apos;at Oud</strong> compare chaque note et chaque accord pour révéler les créations orientales les plus proches — avec écart de tenue et de sillage.
        </p>
      </div>

      <div class="browser-window browser-tall">
        <div class="browser-chrome">
          <span class="win-dots"><i></i><i></i><i></i></span>
          <span class="win-url">miratoud.com — Exemple : Althaïr → Liquid Brun</span>
          <span class="win-pill">Alternative fidèle</span>
        </div>
        <div class="browser-viewport">
          <img src="${shotAlthairAlt}" alt="Alternative orientale Liquid Brun" class="shot-img" />
        </div>
      </div>

      <div class="callout-bar">
        <div>
          <span class="callout-k">FILTRE PAR CONCENTRATION</span>
          <span class="callout-v">Extrait de Parfum · Eau de Parfum Intense · Élixir · Huile / Attar</span>
        </div>
        <span class="callout-pill">92 % ADN commun</span>
      </div>
    `
  ),

  slideShell(
    4, 7, "TENUE & PYRAMIDE",
    `
      <div>
        <p class="eyebrow">PILIER 02 • GUIDE DE PORT COMPLET</p>
        <h2 class="headline">
          Sachez <span class="gold">combien d&apos;heures il tient</span> avant de commander.
        </h2>
        <p class="subtitle">
          Pyramide de tête, cœur et fond, saison idéale (Hiver / Été, Jour / Nuit) et signature des ingrédients qui font vraiment durer le sillage sur votre peau.
        </p>
      </div>

      <div class="browser-window browser-tall">
        <div class="browser-chrome">
          <span class="win-dots"><i></i><i></i><i></i></span>
          <span class="win-url">miratoud.com — Exemple : Lattafa Khamrah</span>
          <span class="win-pill">Hiver 48% · Nuit 70%</span>
        </div>
        <div class="browser-viewport">
          <img src="${shotKhamrahPyra}" alt="Pyramide olfactive et Guide de port Khamrah" class="shot-img" />
        </div>
      </div>

      <div class="callout-bar">
        <div>
          <span class="callout-k">COMPRENDRE CHAQUE NOTE</span>
          <span class="callout-v">Cannelle, Bergamote, Praline, Vanille &amp; Ambre — expliqués clairement</span>
        </div>
        <span class="callout-pill">Anti-achat à l'aveugle</span>
      </div>
    `
  ),

  slideShell(
    5, 7, "ART DU LAYERING",
    `
      <div>
        <p class="eyebrow">PILIER 03 • SIMULATEUR DE LAYERING ORIENTAL</p>
        <h2 class="headline">
          Créez votre <span class="gold">sillage unique</span> en associant deux parfums.
        </h2>
        <p class="subtitle">
          Sélectionnez une base huileuse (attar) et une eau de parfum : Mir&apos;at Oud révèle leur score d&apos;harmonie, leurs notes ponts et l&apos;ordre d&apos;application idéal.
        </p>
      </div>

      <div class="glass-box">
        <div class="layering-grid">
          <div class="bottle-box">
            <span class="role-tag">Étape 1 · Base Huile</span>
            <p class="bottle-brand">AJMAL</p>
            <p class="bottle-name">Dahn Al Oudh Atheer</p>
            <p class="bottle-meta">Attar • Fixe le sillage sur peau</p>
          </div>
          <div style="text-align:center;">
            <div class="harmony-ring">
              <span class="harmony-val">89%</span>
              <span class="harmony-lbl">Accord Royal</span>
            </div>
          </div>
          <div class="bottle-box">
            <span class="role-tag">Étape 2 · Voile EDP</span>
            <p class="bottle-brand">LATTAFA</p>
            <p class="bottle-name">Oud for Glory</p>
            <p class="bottle-meta">Eau de Parfum • Diffuse l&apos;aura</p>
          </div>
        </div>
        <div class="chip-row" style="margin-top:24px; justify-content:center;">
          <span class="chip chip-emerald">Synergie : Bois d&apos;Oud × Safran</span>
          <span class="chip">Notes Ponts : Oud · Épices Chaudes</span>
        </div>
      </div>

      <div class="callout-bar">
        <div>
          <span class="callout-k">CONSEIL DE PORT</span>
          <span class="callout-v">Appliquez toujours l&apos;attar sur peau hydratée, puis 2 vaporisations d&apos;EDP par-dessus.</span>
        </div>
        <span class="callout-pill">Tenue décuplée</span>
      </div>
    `
  ),

  slideShell(
    6, 7, "MAISONS & ÉCRIN",
    `
      <div>
        <p class="eyebrow">UN ÉCRIN PENSÉ POUR LES PASSIONNÉS</p>
        <h2 class="headline">
          <span class="gold">71 maisons du Golfe</span>, 5 familles, Français &amp; Anglais.
        </h2>
        <p class="subtitle">
          Lattafa, Armaf, Afnan, Al Haramain, French Avenue, Rasasi, Paris Corner, Swiss Arabian… Explorez chaque maison et créez votre Garde-Robe personnelle.
        </p>
      </div>

      <div style="display:grid; grid-template-columns:1fr; gap:18px;">
        <div class="browser-window browser-dual">
          <div class="browser-chrome">
            <span class="win-dots"><i></i><i></i><i></i></span>
            <span class="win-url">miratoud.com/maisons/lattafa-perfumes</span>
            <span class="win-pill">Page Maison Complète</span>
          </div>
          <div class="browser-viewport">
            <img src="${shotMaisonLattafa}" alt="Page Maison Lattafa Perfumes" class="shot-img" />
          </div>
        </div>

        <div class="browser-window browser-dual">
          <div class="browser-chrome">
            <span class="win-dots"><i></i><i></i><i></i></span>
            <span class="win-url">miratoud.com — Mode Clair Ivoire &amp; Mode Sombre Obsidienne</span>
            <span class="win-pill">FR | EN</span>
          </div>
          <div class="browser-viewport">
            <img src="${shotHomeLight}" alt="Mir'at Oud Mode Clair Ivoire" class="shot-img" />
          </div>
        </div>
      </div>
    `
  ),

  slideShell(
    7, 7, "VOTRE TOUR",
    `
      <div style="text-align:center; display:flex; flex-direction:column; align-items:center; gap:24px;">
        <img src="${medallionUri}" alt="Mir'at Oud" style="width:128px; height:128px; border-radius:9999px; box-shadow:0 18px 46px rgba(0,0,0,0.85);" />
        <span lang="ar" dir="rtl" style="font-family:'Amiri',serif; font-size:58px; color:#f4d37b; line-height:1;">
          مِرْآة العُود
        </span>
        <h2 class="headline headline-xl" style="max-width:860px;">
          Quel parfum voulez-vous que j&apos;analyse <span class="gold">en premier</span> ?
        </h2>
        <p class="subtitle" style="max-width:780px; text-align:center; font-size:22px;">
          Écrivez le nom de votre parfum préféré en commentaire — je publie les meilleures alternatives orientales et un combo layering dans les prochains posts.
        </p>

        <div class="kpi-strip kpi-3" style="width:100%; margin-top:8px;">
          <div class="kpi-card" style="text-align:center;"><span class="kpi-val">140k+</span><span class="kpi-lbl">Fragrances</span></div>
          <div class="kpi-card" style="text-align:center;"><span class="kpi-val">71</span><span class="kpi-lbl">Maisons Orientales</span></div>
          <div class="kpi-card" style="text-align:center;"><span class="kpi-val">FR / EN</span><span class="kpi-lbl">Gratuit &amp; Libre</span></div>
        </div>

        <div class="callout-bar" style="width:100%; justify-content:center; gap:22px; padding:22px 28px;">
          <span class="cta-url" style="font-size:28px;">miratoud.com</span>
          <span class="callout-pill" style="font-size:15px;">Enregistrez ce post 🔖</span>
        </div>
      </div>
    `,
    "Suivez @miratoud • Commentez ↓",
    `<img src="${oudMacroUri}" alt="Bois d'Oud et Ambre" class="insta-cover-bg" style="opacity:0.28;" /><div class="insta-cover-veil" style="background:radial-gradient(circle at center, rgba(8,11,20,0.62) 0%, #06080f 85%);"></div>`
  ),
];

function buildHtml(slides) {
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <style>${SHARED_CSS}</style>
</head>
<body>${slides.join("\n")}</body>
</html>`;
}

async function renderDeck(name, slides, outDir, prefix, pdfPath = null) {
  const html = buildHtml(slides);
  // Brand-Safe assertion: ensure zero occurrence of forbidden words in rendered text
  const textOnly = html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ");
  if (/\b(dupe|dupes|clone|clones)\b/i.test(textOnly)) {
    throw new Error(`Brand-Safe violation detected in ${name} deck!`);
  }

  const htmlPath = `/tmp/mirat-social-${name}.html`;
  fs.writeFileSync(htmlPath, html, "utf-8");

  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(`file://${htmlPath}`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(450);

  for (let i = 1; i <= slides.length; i++) {
    const loc = page.locator(`section[data-slide="${i}"]`);
    const outPath = path.join(outDir, `${prefix}-0${i}.jpg`);
    await loc.screenshot({ path: outPath, type: "jpeg", quality: 93 });
    const kb = Math.round(fs.statSync(outPath).size / 1024);
    console.log(`[${name}] rendered ${prefix}-0${i}.jpg (${kb} KB)`);
  }

  await browser.close();

  if (pdfPath) {
    const pyBin = fs.existsSync(path.join(REPO_ROOT, ".venv/bin/python"))
      ? path.join(REPO_ROOT, ".venv/bin/python")
      : "python3";
    execFileSync(
      pyBin,
      [
        "-c",
        `from PIL import Image; from pathlib import Path; d = Path(${JSON.stringify(outDir)}); imgs = [Image.open(d / f"${prefix}-0{i}.jpg").convert("RGB") for i in range(1, ${slides.length + 1})]; imgs[0].save(${JSON.stringify(pdfPath)}, save_all=True, append_images=imgs[1:], resolution=144.0)`,
      ],
      { stdio: "inherit" }
    );
    const mb = (fs.statSync(pdfPath).size / 1024 / 1024).toFixed(2);
    console.log(`[${name}] exported PDF -> ${pdfPath} (${mb} MB)`);
  }
}

// Write copywriting files alongside each git-ignored pack
fs.writeFileSync(
  path.join(LINKEDIN_DIR, "POST_LINKEDIN_V2.md"),
  `# Post LinkedIn V2 — Brand-Safe (Mir'at Oud)

## Titres PDF recommandés (≤ 58 caractères)
- \`Mir'at Oud : 3 moteurs IA pour la parfumerie orientale\` *(54 car.)*
- \`Choisir un parfum oriental sans acheter à l'aveugle\` *(51 car.)*

---

## Texte du post prêt à publier

Acheter un parfum oriental en ligne sans pouvoir le sentir, c'est souvent miser à l'aveugle.

Entre les 71 maisons du Golfe (Lattafa, Armaf, Afnan, Al Haramain, French Avenue, Ajmal…), les concentrations (Extrait, EDP Intense, Attar) et les avis contradictoires, choisir une fragrance devient vite complexe.

J'ai donc construit **Mir'at Oud** (**miratoud.com**) — une plateforme d'intelligence olfactive complète, développée dans le cadre de ma certification **RNCP Niveau 6 Développeur en Intelligence Artificielle** :

1️⃣ **Moteur d'Affinité Olfactive Orientale**
Architecture en deux étapes (TF-IDF cosinus + reranker LightGBM) scannant 7 743 créations orientales en moins de 5 ms pour révéler les alternatives orientales les plus fidèles, avec écart de tenue et de sillage.

2️⃣ **Prédiction Tenue, Sillage & Saison + Explicabilité TreeSHAP**
Couplée aux propriétés moléculaires réelles de **PubChem (NIH)** : aucune boîte noire, chaque ingrédient explique concrètement pourquoi la fragrance tient 4 h ou 10 h.

3️⃣ **Simulateur de Layering Oriental**
Modélisation des synergies entre huiles concentrées (attars) et eaux de parfum (NPMI lissé + contrefactuel SHAP) pour recommander l'ordre d'application et les notes ponts.

🌍 **Nouveautés récentes :**
- Interface **bilingue FR / EN** (Next.js 15 + \`next-intl\`, \`hreflang\`, données natives anglaises)
- **Dual-Theme Liquid Glass** (Obsidienne Nocturne & Ivoire Haussmannien)
- Pipeline Médaillon Open Data (**zéro scraping illicite**), CI/CD 6 gates, Playwright E2E & scan sécurité Trivy.

👇 Glissez le carrousel pour voir les vraies captures de l'application — et dites-moi en commentaire quel parfum vous aimeriez tester en premier !

🔗 Code source & architecture : https://github.com/John-Do59/mirat-oud
🌐 Domaine : https://miratoud.com

#IntelligenceArtificielle #MachineLearning #MLOps #DataEngineering #NextJS #FastAPI #ParfumerieOrientale #MiratOud
`,
  "utf-8"
);

fs.writeFileSync(
  path.join(INSTAGRAM_DIR, "CAPTION_INSTAGRAM.md"),
  `# Pack Instagram V2 — Carrousel de Lancement (à épingler)

## Légende prête à publier (FR)

Bienvenue sur **Mir'at Oud — مِرْآة العُود** ✨

Commander un parfum oriental en ligne sans jamais l'avoir senti, c'est terminé.

Avec **miratoud.com**, explorez plus de **140 237 fragrances** et **71 maisons du Golfe** (Lattafa, Armaf, Afnan, Al Haramain, Ajmal, French Avenue, Rasasi, Paris Corner…) :

✦ **Affinité Olfactive** — Trouvez l'alternative orientale la plus fidèle à votre parfum préféré (Extrait, EDP Intense, Élixir ou Attar).
✦ **Tenue, Sillage & Saison** — Découvrez la pyramide complète et la persistance réelle avant de commander.
✦ **Art du Layering Oriental** — Associez une huile concentrée et une eau de parfum pour créer votre signature unique.
✦ **Français & English** — Pensé pour tous les passionnés, en mode Obsidienne ou Ivoire.

🔖 **Enregistrez ce post** pour votre prochain flacon.
👇 **Commentez le nom de votre parfum préféré** : je publie les meilleures alternatives orientales et un combo layering dès cette semaine !

---

## Hashtags ciblés (copier en fin de légende ou en 1er commentaire)

#MiratOud #ParfumOriental #ParfumerieOrientale #ParfumDubai #Oud #LayeringParfum #Lattafa #FrenchAvenue #Armaf #Afnan #AlHaramain #Ajmal #ParfumDeNiche #FragranceAddict #Sillage #ParfumHiver #AmbreOud

---

## 3 Idées de Reels courts (15–25 s) à tourner juste après ce post

1. **Reel #1 — « Si vous aimez Althaïr (Parfums de Marly)… »**
   - 0–3 s : Plan serré sur votre écran mobile Mir'at Oud (jauge 92 % + *Liquid Brun*).
   - 3–12 s : Les 3 notes communes (Vanille Bourbon, Cannelle, Praline) + badge tenue.
   - 12–18 s : *« Commentez votre parfum préféré pour le prochain comparatif sur miratoud.com »*.

2. **Reel #2 — « Le combo Layering Oriental 89 % Accord Royal »**
   - Base huile *Ajmal Dahn Al Oudh Atheer* + voile *Lattafa Bade'e Al Oud Oud for Glory*.
   - Montrer le score d'harmonie + l'astuce peau hydratée avant vaporisation.

3. **Reel #3 — « Pourquoi Khamrah tient toute la soirée d'hiver ? »**
   - Pyramide + Guide de Port (48 % Hiver / 70 % Nuit) + notes de fond denses (Vanille, Benjoin, Tonka).
`,
  "utf-8"
);

await renderDeck("linkedin-v2", linkedinSlides, LINKEDIN_SLIDES, "slide", LINKEDIN_PDF);
await renderDeck("instagram-v2", instagramSlides, INSTAGRAM_SLIDES, "insta", null);
console.log("Both Brand-Safe V2 social packs generated successfully!");
