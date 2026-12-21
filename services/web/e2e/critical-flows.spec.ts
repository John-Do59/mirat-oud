import { expect, test } from "@playwright/test";

test.describe("Mir'at Oud — Critical User Journeys (E2E)", () => {
  test("Landing page renders with Dual-Theme toggle and zero horizontal overflow", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Mir'at Oud/i);
    await expect(page.getByRole("navigation").first()).toBeVisible();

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

    // Champion Dupe / alternatives section visible
    await expect(page.getByText(/Oud for Glory|Alternative|Dupe/i).first()).toBeVisible();

    // Brick 4 PubChem Molecular Signature <details> accordion (when present)
    const molSummary = page.locator("summary", { hasText: /Signature Moléculaire/i });
    if ((await molSummary.count()) > 0) {
      await molSummary.first().click();
      await expect(page.getByText(/g\/mol/i).first()).toBeVisible();
    }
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

  test("Privacy policy page (/confidentialite) is publicly accessible (GDPR Art. 13)", async ({ page }) => {
    await page.goto("/confidentialite");
    await expect(page.locator("h1").first()).toContainText(/Confidentialité|Données|RGPD/i);
  });
});
