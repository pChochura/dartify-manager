import { test, expect } from '../fixtures/test-base';
import { cleanupTestTournaments } from '../fixtures/seed';
import { TournamentWizardPage } from '../page-objects/TournamentWizardPage';
import { TournamentRosterPage } from '../page-objects/TournamentRosterPage';

test.describe('Player Swapping and In-Place Substitution', () => {
  let tournamentId: string;

  test.beforeEach(async () => {
    await cleanupTestTournaments();
  });

  test.afterEach(async () => {
    if (tournamentId) {
      await cleanupTestTournaments();
    }
  });

  test('allows organizer to swap players in draft canvas and substitute a player in-progress', async ({ page }) => {
    const wizard = new TournamentWizardPage(page);
    const roster = new TournamentRosterPage(page);

    // 1. Create Tournament
    tournamentId = await wizard.createTournament({
      name: `E2E Swap & Sub Test ${Date.now()}`,
    });

    // 2. Add 4 players
    await roster.gotoRoster(tournamentId);
    await roster.addPlayer('Gracz Pierwotny');
    await roster.addPlayer('Gracz Drugi');
    await roster.addPlayer('Gracz Trzeci');
    await roster.addPlayer('Gracz Czwarty');

    // 3. Confirm Attendance
    await roster.confirmAllAttendance();

    // 4. Navigate to Viewer/Draft view where StartTournamentDraftCanvas is rendered
    await page.goto(`/dashboard/tournaments/${tournamentId}?tab=viewer`);
    await page.reload();
    await page.waitForLoadState('domcontentloaded');

    // Wait for the draft canvas swap triggers to be visible
    const firstSwapTrigger = page.locator('[data-swap-trigger]').first();
    await expect(firstSwapTrigger).toBeVisible({ timeout: 10_000 });

    // 5. Test Pre-Start In-Place Swap
    await firstSwapTrigger.click();

    // Wait for the floating swap popover
    const swapPopup = page.locator('[data-swap-overlay-popup="true"]');
    await expect(swapPopup).toBeVisible({ timeout: 5_000 });

    // Click on another candidate in the popover to execute swap
    const candidateBtn = swapPopup.locator('button').filter({ hasText: /Gracz Czwarty/i });
    if (await candidateBtn.count() > 0) {
      await candidateBtn.first().click();
    } else {
      await swapPopup.locator('button').nth(1).click();
    }

    // Verify popup closed after swap
    await expect(swapPopup).toBeHidden({ timeout: 5_000 });

    // 6. Launch Tournament
    await roster.startTournament();

    // 7. Test In-Progress Player Substitution
    // Navigate to Roster tab with a fresh reload so server-rendered tournament.status is 'in_progress'
    await page.goto(`/dashboard/tournaments/${tournamentId}?tab=roster`);
    await page.reload();
    await page.waitForLoadState('domcontentloaded');
    await page.waitForSelector('text=Gracz Pierwotny', { timeout: 10_000 });

    // Open More Actions dropdown for the last player ("Gracz Pierwotny" who was swapped to position #4)
    const moreActionsBtn = page.getByRole('button', { name: /(More actions|Więcej akcji)/i }).last();
    await moreActionsBtn.click();

    // In dropdown, click "Substitute" / "Zastąp"
    const substituteOption = page.getByRole('menuitem').filter({
      hasText: /(Substitute|Zastąp)/i,
    });
    await expect(substituteOption).toBeVisible({ timeout: 5_000 });
    await substituteOption.click();

    // Fill new nickname in SubstitutePlayerDialog
    const substituteInput = page.locator('#substitute-nickname-input');
    await expect(substituteInput).toBeVisible({ timeout: 5_000 });
    await substituteInput.fill('Nowy Rezerwowy');

    // Submit substitution
    const confirmSubBtn = page.locator('button[type="submit"]').filter({
      hasText: /(Zatwierdź|Confirm|Zastąp|Substitute)/i,
    });
    await confirmSubBtn.click();

    // Verify dialog closes and roster displays new substitute nickname
    await expect(substituteInput).toBeHidden({ timeout: 5_000 });
    await expect(page.locator('text=Nowy Rezerwowy')).toBeVisible({ timeout: 10_000 });

    // 8. Verify substitution is reflected in Matches / Bracket tab
    await page.goto(`/dashboard/tournaments/${tournamentId}?tab=matches`);
    await expect(page.locator('text=Nowy Rezerwowy')).toBeVisible({ timeout: 10_000 });
  });
});
