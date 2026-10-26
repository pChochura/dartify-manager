import { test, expect } from '../fixtures/test-base';
import { cleanupTestTournaments, getAdminClient } from '../fixtures/seed';
import { TournamentWizardPage } from '../page-objects/TournamentWizardPage';

test.describe('Tournament Multi-Division Architecture', () => {
  let rootTournamentId: string;

  test.beforeEach(async () => {
    await cleanupTestTournaments();
  });

  test.afterEach(async () => {
    if (rootTournamentId) {
      await cleanupTestTournaments();
    }
  });

  test('creates multi-division tournament with Open and Women divisions, navigates division bar, and adds live category', async ({
    page,
  }) => {
    const wizard = new TournamentWizardPage(page);
    const tournamentName = `E2E Divisions ${Date.now()}`;

    // 1. Open Wizard
    await wizard.goto();
    await wizard.fillTournamentName(tournamentName);

    // 2. In Additional Categories, click "Women" preset
    const womenPresetBtn = page.locator('button').filter({
      hasText: /^(Women|Kobiety)$/i,
    }).first();
    await expect(womenPresetBtn).toBeVisible({ timeout: 5_000 });
    await womenPresetBtn.click();

    // Verify Women division card is added
    const womenDivisionCard = page.locator('input[value="Women"], input[value="Kobiety"]').first();
    await expect(womenDivisionCard).toBeVisible({ timeout: 5_000 });

    // 3. Submit tournament creation
    await wizard.submit();

    // Extract root tournament ID from URL
    const url = page.url();
    rootTournamentId = url.split('/').pop()!;
    expect(rootTournamentId).toBeTruthy();

    // 4. Verify DivisionSwitcherBar appears with both "Open" and "Women"
    const openDivisionTab = page.getByRole('link', {
      name: /Open/i,
    }).first();
    const womenDivisionTab = page.getByRole('link', {
      name: /Women|Kobiety/i,
    }).first();

    await expect(openDivisionTab).toBeVisible({ timeout: 10_000 });
    await expect(womenDivisionTab).toBeVisible({ timeout: 10_000 });

    // 5. Click Women division tab to navigate to the child division
    const womenHref = await womenDivisionTab.getAttribute('href');
    expect(womenHref).toBeTruthy();
    expect(womenHref).not.toContain(rootTournamentId);

    await womenDivisionTab.click();
    await page.waitForURL(womenHref!);

    // 6. Test adding a 3rd division (Juniors) live via DivisionSwitcherBar
    const addDivisionBtn = page.getByRole('button', {
      name: /(Add Division|Dodaj kategorię)/i,
    });
    await expect(addDivisionBtn).toBeVisible({ timeout: 5_000 });
    await addDivisionBtn.click();

    // Dialog opens -> select Juniors preset
    const juniorsPresetBtn = page
      .locator('[role="dialog"]')
      .locator('button')
      .filter({ hasText: /(Juniors|Juniorzy)/i })
      .first();
    await expect(juniorsPresetBtn).toBeVisible({ timeout: 5_000 });
    await juniorsPresetBtn.click();

    // Submit dialog form
    const dialogSubmitBtn = page
      .locator('[role="dialog"]')
      .locator('button[type="submit"]')
      .last();
    await dialogSubmitBtn.click();

    // Verify 3rd division tab appears in DivisionSwitcherBar
    const juniorsDivisionTab = page.getByRole('link', {
      name: /Juniors|Juniorzy/i,
    }).first();
    await expect(juniorsDivisionTab).toBeVisible({ timeout: 10_000 });

    // 7. Verify in database that child tournaments point to root tournament
    const admin = getAdminClient();
    const { data: divisions, error } = await admin
      .from('tournaments')
      .select('id, division_name, parent_tournament_id')
      .or(`id.eq.${rootTournamentId},parent_tournament_id.eq.${rootTournamentId}`);

    expect(error).toBeNull();
    expect(divisions).toBeTruthy();
    // At least 3 division rows: Open (root), Women, Juniors
    expect(divisions!.length).toBeGreaterThanOrEqual(3);
  });
});
