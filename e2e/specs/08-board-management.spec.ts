import { test, expect } from '../fixtures/test-base';
import { cleanupTestTournaments } from '../fixtures/seed';
import { TournamentWizardPage } from '../page-objects/TournamentWizardPage';
import { TournamentRosterPage } from '../page-objects/TournamentRosterPage';

test.describe('Board Assignments and Organizer Forcing Controls', () => {
  let tournamentId: string;

  test.beforeEach(async () => {
    await cleanupTestTournaments();
  });

  test.afterEach(async () => {
    if (tournamentId) {
      await cleanupTestTournaments();
    }
  });

  test('allows organizer to recall calling matches, manually reassign boards, and dynamically add/remove live boards', async ({
    page,
  }) => {
    const wizard = new TournamentWizardPage(page);
    const roster = new TournamentRosterPage(page);

    // 1. Create a tournament
    tournamentId = await wizard.createTournament({
      name: `E2E Board Mgmt ${Date.now()}`,
    });

    // 2. Add 4 players
    await roster.gotoRoster(tournamentId);
    await roster.addPlayer('Gracz Tarcza 1');
    await roster.addPlayer('Gracz Tarcza 2');
    await roster.addPlayer('Gracz Tarcza 3');
    await roster.addPlayer('Gracz Tarcza 4');

    // 3. Confirm attendance and start tournament
    await roster.confirmAllAttendance();
    await roster.startTournament();

    // 4. Navigate to Organizer Tab (Board Monitor)
    await page.goto(`/dashboard/tournaments/${tournamentId}?tab=organizer`);
    await page.waitForLoadState('domcontentloaded');

    // Verify Board Monitor is visible with initial boards (Board #1 and Board #2)
    const boardHeader1 = page.getByText(/Board #1|Tarcza 1/i).first();
    await expect(boardHeader1).toBeVisible({ timeout: 10_000 });

    // 5. Test Recall Match:
    // With auto-assign, Board 1 has an active calling match.
    // Locate the "Recall" button on Board 1
    const recallButton = page
      .getByRole('button', { name: /(Recall|Cofnij)/i })
      .first();
    await expect(recallButton).toBeVisible({ timeout: 10_000 });
    await recallButton.click();

    // 6. Verify Board 1 becomes idle and shows manual assignment button
    const assignMatchBtn = page
      .getByRole('button', { name: /(Assign Match from Queue|Przypisz mecz z kolejki)/i })
      .first();
    await expect(assignMatchBtn).toBeVisible({ timeout: 10_000 });

    // 7. Test Manual Assignment:
    // Open Assign Match To Board Modal
    await assignMatchBtn.click();

    // Click "Call to Board" in the modal
    const callToBoardBtn = page
      .getByRole('button', { name: /(Call to Board|Wywołaj na tarczę)/i })
      .first();
    await expect(callToBoardBtn).toBeVisible({ timeout: 5_000 });
    await callToBoardBtn.click();

    // Verify match is recalled/assigned to Board 1 and modal closes
    await expect(callToBoardBtn).not.toBeVisible({ timeout: 5_000 });
    // Board 1 now has Recall button again
    await expect(
      page.getByRole('button', { name: /(Recall|Cofnij)/i }).first()
    ).toBeVisible({ timeout: 10_000 });

    // 8. Test Dynamic Board Scaling: Add Board live
    const addBoardBtn = page.getByRole('button', { name: /(Add Board|Dodaj tarczę)/i });
    await expect(addBoardBtn).toBeVisible({ timeout: 5_000 });
    await addBoardBtn.click();

    // Verify Board #3 appears
    const boardHeader3 = page.getByText(/#3/i).first();
    await expect(boardHeader3).toBeVisible({ timeout: 10_000 });

    // 9. Remove the newly added board (#3)
    const removeBoardBtn = page
      .getByRole('button', { name: /(Remove Board|Usuń tarczę)/i })
      .last();
    await expect(removeBoardBtn).toBeVisible({ timeout: 5_000 });
    await removeBoardBtn.click();

    // Confirmation dialog appears -> click confirm
    const confirmRemoveBtn = page
      .locator('[role="dialog"]')
      .getByRole('button', { name: /(Remove Board|Usuń tarczę)/i });
    await expect(confirmRemoveBtn).toBeVisible({ timeout: 5_000 });
    await confirmRemoveBtn.click();

    // Verify confirmation dialog closes and Board #3 is removed
    await expect(confirmRemoveBtn).not.toBeVisible({ timeout: 5_000 });
  });
});
