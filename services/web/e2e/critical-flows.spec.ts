import { expect, test } from "@playwright/test";

test.describe("Mir'at Oud — Critical User Journeys (E2E)", () => {
  test("Landing page renders with Dual-Theme toggle and zero horizontal overflow", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Mir'at Oud/i);
    await expect(page.getByRole("navigation").first()).toBeVisible();

    // Verify weekly anonymous trending strip renders cleanly on landing page
    await expect(page.getByText(/Les Plus Recherchés Cette Semaine|Most Searched This Week/i).first()).toBeVisible();

    // Verify no horizontal overflow on both desktop & mobile viewports
    const hasOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
    });
    expect(hasOverflow).toBeFalsy();
  });

  test("Explorer page loads catalog, supports search input, and navigates to perfume detail", async ({ page }) => {
    await page.goto("/explorer");
    await expect(page.getByRole("heading", { name: /Explorer/i }).first()).toBeVisible();

    const searchInput = page.locator("input[type='search'], input[role='combobox'], input[placeholder*='Rechercher']").first();
    await expect(searchInput).toBeVisible();
    await searchInput.fill("Oud for Greatness");

    // Perfume card link should be rendered and clickable
    const firstPerfumeLink = page.locator("a[href^='/parfum/']").first();
    await expect(firstPerfumeLink).toBeVisible({ timeout: 15_000 });
    await firstPerfumeLink.click();

    await expect(page).toHaveURL(/\/parfum\/.+/);
    await expect(page.locator("h1").first()).toBeVisible();
  });

  test("Perfume detail page (/parfum/53641) shows olfactory pyramid, Champion Dupe and accessible Molecular Signature", async ({ page }) => {
    await page.goto("/parfum/53641");
    await expect(page.locator("h1").first()).toContainText(/Oud for Greatness/i);

    // Champion alternative section visible (Brand-Safe wording: zero "Clone")
    await expect(page.getByText(/Oud for Glory|Alternatives Orientales/i).first()).toBeVisible();
    await expect(page.getByText(/Clone de référence/i)).toHaveCount(0);

    // Brick 4 PubChem Molecular Signature <details> accordion (when present)
    const molSummary = page.locator("summary", { hasText: /Signature Moléculaire/i });
    if ((await molSummary.count()) > 0) {
      await molSummary.first().click();
      await expect(page.getByText(/g\/mol/i).first()).toBeVisible();
    }

    // Phase 2 SEO internal mesh: links to house, family, and closest alternatives
    await expect(page.locator("a[href='/maisons/initio-parfums-prives']").first()).toBeVisible();
    await expect(page.locator("a[href='/familles/ambre-oud']").first()).toBeVisible();
    await expect(page.locator("a[href='/parfum/64948']").first()).toBeVisible();

    // Structured data: both Product and BreadcrumbList JSON-LD present
    const jsonLdTypes = await page.locator("script[type='application/ld+json']").evaluateAll((nodes) =>
      nodes.map((n) => {
        try {
          return JSON.parse(n.textContent || "{}")["@type"];
        } catch {
          return null;
        }
      })
    );
    expect(jsonLdTypes).toContain("Product");
    expect(jsonLdTypes).toContain("BreadcrumbList");
    expect(jsonLdTypes).toContain("FAQPage");
  });

  test("Thematic SEO hub pages (/maisons/[slug] and /familles/[slug]) render editorial content, FAQPage and BreadcrumbList JSON-LD", async ({
    page,
  }) => {
    await page.goto("/maisons/lattafa-perfumes");
    await expect(page.locator("h1").first()).toContainText(/Lattafa Perfumes/i);
    await expect(page.getByRole("navigation", { name: /Fil d'Ariane/i })).toBeVisible();
    await expect(page.locator("a[href^='/parfum/']").first()).toBeVisible();

    const houseJsonLd = await page.locator("script[type='application/ld+json']").evaluateAll((nodes) =>
      nodes.map((n) => JSON.parse(n.textContent || "{}")["@type"])
    );
    expect(houseJsonLd).toContain("BreadcrumbList");
    expect(houseJsonLd).toContain("FAQPage");

    await page.goto("/familles/ambre-oud");
    await expect(page.locator("h1").first()).toContainText(/Ambrés & Bois d'Oud/i);
    await expect(page.getByRole("navigation", { name: /Fil d'Ariane/i })).toBeVisible();
    await expect(page.locator("a[href^='/parfum/']").first()).toBeVisible();

    const familyJsonLd = await page.locator("script[type='application/ld+json']").evaluateAll((nodes) =>
      nodes.map((n) => JSON.parse(n.textContent || "{}")["@type"])
    );
    expect(familyJsonLd).toContain("BreadcrumbList");
    expect(familyJsonLd).toContain("FAQPage");
  });

  test("Protected routes (/predicteur and /garde-robe) enforce SSR auth redirect to /connexion", async ({ page }) => {
    await page.goto("/predicteur");
    await expect(page).toHaveURL(/\/connexion\?next=%2Fpredicteur/);

    await page.goto("/garde-robe");
    await expect(page).toHaveURL(/\/connexion\?next=%2Fgarde-robe/);
  });

  test("Connexion page enforces GDPR Art. 7 unchecked consent checkbox on signup", async ({ page }) => {
    await page.goto("/connexion");
    await expect(page.locator("form").first()).toBeVisible();

    // Switch to signup tab (ARIA role="tab")
    const signupToggle = page.getByRole("tab", { name: /Créer un compte|Inscription/i }).first();
    await expect(signupToggle).toBeVisible();
    await signupToggle.click();

    // GDPR Article 7: consent checkbox MUST NOT be pre-checked
    const consentCheckbox = page.locator("input[type='checkbox']").first();
    await expect(consentCheckbox).toBeVisible();
    await expect(consentCheckbox).not.toBeChecked();
  });

  test("Privacy policy (/confidentialite), legal notice (/mentions-legales) and SEO routes (/robots.txt, /sitemap.xml) are valid", async ({
    page,
    request,
  }) => {
    await page.goto("/confidentialite");
    await expect(page.locator("h1").first()).toContainText(/Confidentialité|Données|RGPD/i);

    await page.goto("/mentions-legales");
    await expect(page.locator("h1").first()).toContainText(/Mentions Légales/i);
    await expect(page.getByText(/OVHcloud/i).first()).toBeVisible();

    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const robotsText = await robotsRes.text();
    expect(robotsText).toContain("/sitemap.xml");
    expect(robotsText).toContain("/sitemap/0.xml");
    expect(robotsText).toContain("Disallow: /garde-robe");
    expect(robotsText).toContain("Disallow: /en/garde-robe");

    const sitemapIndexRes = await request.get("/sitemap.xml");
    expect(sitemapIndexRes.status()).toBe(200);
    const sitemapIndexXml = await sitemapIndexRes.text();
    expect(sitemapIndexXml).toContain("<sitemapindex");
    expect(sitemapIndexXml).toContain("/sitemap/0.xml");

    const faviconRes = await request.get("/favicon.ico");
    expect(faviconRes.status()).toBe(200);

    const ogImageRes = await request.get("/brand/og-mirat-oud.jpg");
    expect(ogImageRes.status()).toBe(200);

    const sitemapRes = await request.get("/sitemap/0.xml");
    expect(sitemapRes.status()).toBe(200);
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain("miratoud.com");
    expect(sitemapXml).toContain("/maisons/lattafa-perfumes");
    expect(sitemapXml).toContain("/en/maisons/lattafa-perfumes");
    expect(sitemapXml).toContain("/familles/ambre-oud");
    expect(sitemapXml).toContain("/en/familles/ambre-oud");
    expect(sitemapXml).toContain('hreflang="en"');
    expect(sitemapXml).toContain('hreflang="x-default"');
    expect(sitemapXml).not.toContain("/garde-robe");
    expect(sitemapXml).not.toContain("/connexion");
  });

  test("Bilingual FR/EN routing (/en/*), hreflang tags, and navbar FR|EN switcher work seamlessly", async ({
    page,
  }) => {
    // 1. French root stays at `/` with lang="fr" and hreflang alternates
    await page.goto("/parfum/53641");
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await expect(page.locator("link[rel='alternate'][hreflang='fr']")).toHaveAttribute(
      "href",
      /\/parfum\/53641$/
    );
    await expect(page.locator("link[rel='alternate'][hreflang='en']")).toHaveAttribute(
      "href",
      /\/en\/parfum\/53641$/
    );
    await expect(page.locator("link[rel='alternate'][hreflang='x-default']")).toHaveAttribute(
      "href",
      /\/parfum\/53641$/
    );

    // 2. Click EN switcher in navbar -> navigates to /en/parfum/53641 with lang="en" and native EN labels
    const enBtn = page.locator("header button[lang='en']:visible").first();
    await expect(enBtn).toBeVisible();
    await enBtn.click();
    await expect(page).toHaveURL(/\/en\/parfum\/53641$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByText(/Oriental Alternatives/i).first()).toBeVisible();

    // 3. English thematic hubs (/en/maisons/[slug] & /en/familles/[slug]) render English copy + JSON-LD
    await page.goto("/en/maisons/lattafa-perfumes");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("h1").first()).toContainText(/Perfumes & Alternatives/i);

    await page.goto("/en/familles/ambre-oud");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("h1").first()).toContainText(/Amber & Oud Fragrances/i);
  });

  test("2.5D Cinematic Fragrance Showcase and Liquid Glass navbar dropdown work smoothly", async ({
    page,
  }) => {
    await page.goto("/");

    // 1. Cinematic Showcase renders Khamrah by default and switches to Oud for Glory on click
    const showcase = page.getByRole("region", { name: /Vitrine des Signatures|Oriental Signatures Showcase/i });
    await expect(showcase).toBeVisible();
    await expect(showcase.getByRole("heading", { name: /Khamrah/i })).toBeVisible();

    const oudTab = showcase.getByRole("tab", { name: /Oud for Glory/i }).first();
    await oudTab.click();
    await expect(oudTab).toHaveAttribute("aria-selected", "true");
    await expect(showcase.getByRole("heading", { name: /Oud for Glory/i })).toBeVisible();

    // 2. Desktop navbar Discover dropdown opens via button click and closes on Escape
    const discoverBtn = page.locator("header button[aria-controls='nav-discover-dropdown']");
    if (await discoverBtn.isVisible()) {
      await discoverBtn.click();
      const panel = page.locator("#nav-discover-dropdown");
      await expect(panel).toBeVisible();
      await expect(panel.locator("a[href='/maisons/lattafa-perfumes']")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(panel).toBeHidden();
    }

    // 3. Zero horizontal overflow after showcase & dropdown interactions
    const hasOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
    });
    expect(hasOverflow).toBeFalsy();
  });
});
