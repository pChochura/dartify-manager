import { test, expect } from '../fixtures/test-base';
import { cleanupTestTournaments, getTournamentFirstBoardId } from '../fixtures/seed';

test.describe('Board Tablet Station & TV Scoreboard', () => {
  test.beforeEach(async () => {
    await cleanupTestTournaments();
  });

  test.afterAll(async () => {
    await cleanupTestTournaments();
  });

  test('opens board station tablet view and TV spectator view simultaneously', async ({
    tournamentWizard,
    browser,
  }) => {
    const tournamentName = `E2E Ekran TV ${Date.now()}`;

    // 1. Organizer creates tournament
    const tournamentId = await tournamentWizard.createTournament({
      name: tournamentName,
    });
    const boardId = await getTournamentFirstBoardId(tournamentId);
    expect(boardId).toBeTruthy();

    // 2. Open Board Tablet Station in iPad viewport
    const tabletContext = await browser.newContext({
      viewport: { width: 820, height: 1180 },
    });
    const tabletPage = await tabletContext.newPage();
    await tabletPage.goto(`/board/${boardId}`);
    // Verify board station loaded with Board #1
    await expect(tabletPage.locator('text=#1').first()).toBeVisible({ timeout: 10_000 });

    // 3. Open TV Scoreboard in 1080p desktop viewport
    const tvContext = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
    });
    const tvPage = await tvContext.newPage();
    await tvPage.goto(`/tv/${tournamentId}`);
    // Verify tournament name is rendered on the big screen
    await expect(tvPage.getByText(tournamentName).first()).toBeVisible({ timeout: 10_000 });

    await tabletContext.close();
    await tvContext.close();
  });
});
