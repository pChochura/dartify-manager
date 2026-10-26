import { test, expect } from '../fixtures/test-base';
import { cleanupTestTournaments } from '../fixtures/seed';
import { TournamentWizardPage } from '../page-objects/TournamentWizardPage';
import { TournamentRosterPage } from '../page-objects/TournamentRosterPage';
import { MatchScorerPage } from '../page-objects/MatchScorerPage';

test.describe('Fast Score Entering & Keypad Responsiveness', () => {
  let tournamentId: string;

  test.beforeEach(async () => {
    await cleanupTestTournaments();
  });

  test.afterEach(async () => {
    if (tournamentId) {
      await cleanupTestTournaments();
    }
  });

  test('processes rapid keyboard inputs, corrections via backspace, undo, and tactile keypad without race conditions', async ({
    page,
  }) => {
    const wizard = new TournamentWizardPage(page);
    const roster = new TournamentRosterPage(page);
    const scorer = new MatchScorerPage(page);

    // 1. Create a tournament
    tournamentId = await wizard.createTournament({
      name: `E2E Fast Scoring ${Date.now()}`,
    });

    // 2. Add 2 players
    await roster.gotoRoster(tournamentId);
    await roster.addPlayer('Rapid Dartmaster');
    await roster.addPlayer('Swift Thrower');

    // 3. Confirm attendance and start tournament
    await roster.confirmAllAttendance();
    await roster.startTournament();

    // 4. Open Match Scorer
    const matchHref = await roster.getFirstMatchHref(tournamentId);
    expect(matchHref).toBeTruthy();
    await scorer.goto(matchHref);

    // Verify initial scores are 501
    await expect(page.getByText('501').first()).toBeVisible({ timeout: 10_000 });

    // 5. Fast keyboard entry: P1 throws 100
    await scorer.enterScoreViaKeyboard('100');
    // P1 score should be 401
    await expect(page.getByText('401').first()).toBeVisible({ timeout: 5_000 });

    // 6. Fast keyboard entry: P2 throws 60
    await scorer.enterScoreViaKeyboard('60');
    // P2 score should be 441
    await expect(page.getByText('441').first()).toBeVisible({ timeout: 5_000 });

    // 7. Rapid burst entry: P1 throws 140
    await page.keyboard.type('140', { delay: 30 });
    await page.keyboard.press('Enter');
    // P1 score drops 401 - 140 = 261
    await expect(page.getByText('261').first()).toBeVisible({ timeout: 5_000 });

    // 8. Rapid burst entry: P2 throws 85
    await page.keyboard.type('85', { delay: 30 });
    await page.keyboard.press('Enter');
    // P2 score drops 441 - 85 = 356
    await expect(page.getByText('356').first()).toBeVisible({ timeout: 5_000 });

    // 9. Fast correction with Backspace:
    // P1 starts typing 18... notices error, presses Backspace, types 0, presses Enter -> Score: 10
    await page.keyboard.type('18', { delay: 30 });
    await page.keyboard.press('Backspace');
    await page.keyboard.type('0', { delay: 30 });
    await page.keyboard.press('Enter');
    // P1 score drops 261 - 10 = 251
    await expect(page.getByText('251').first()).toBeVisible({ timeout: 5_000 });

    // 10. Fast Undo:
    // P1 realizes they made a mistake and presses 'u' to undo the 10 throw
    await scorer.undoLastThrow();
    // P1 score reverts back to 261
    await expect(page.getByText('261').first()).toBeVisible({ timeout: 5_000 });

    // 11. Tactile UI Keypad entry: P1 enters 100 via screen keypad
    await scorer.enterScoreViaKeypad('100');
    // P1 score drops 261 - 100 = 161
    await expect(page.getByText('161').first()).toBeVisible({ timeout: 5_000 });

    // Verify both player scores are completely accurate: P1 has 161, P2 has 356
    await expect(page.getByText('161').first()).toBeVisible();
    await expect(page.getByText('356').first()).toBeVisible();
  });
});
