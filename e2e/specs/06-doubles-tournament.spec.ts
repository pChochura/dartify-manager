import { test, expect } from '../fixtures/test-base';
import { cleanupTestTournaments } from '../fixtures/seed';
import { TournamentWizardPage } from '../page-objects/TournamentWizardPage';
import { TournamentRosterPage } from '../page-objects/TournamentRosterPage';
import { MatchScorerPage } from '../page-objects/MatchScorerPage';

test.describe('2v2 Doubles Tournaments Workflow', () => {
  let tournamentId: string;

  test.beforeEach(async () => {
    await cleanupTestTournaments();
  });

  test.afterEach(async () => {
    if (tournamentId) {
      await cleanupTestTournaments();
    }
  });

  test('creates 2v2 doubles tournament, registers pairs, starts tournament, and verifies doubles scorer', async ({
    page,
  }) => {
    const wizard = new TournamentWizardPage(page);
    const roster = new TournamentRosterPage(page);
    const scorer = new MatchScorerPage(page);

    // 1. Create Doubles Tournament
    await wizard.goto();
    await wizard.fillTournamentName(`E2E Debel 2v2 ${Date.now()}`);
    await wizard.selectDoublesFormat();
    await wizard.submit();

    // Extract tournament ID
    const url = page.url();
    tournamentId = url.split('/').pop()!;
    expect(tournamentId).toBeTruthy();

    // 2. Open Roster and add 2 Doubles Pairs
    await roster.gotoRoster(tournamentId);
    await roster.addDoublesPair('Adam Alfa', 'Artur Alfa', 'Alfa Orły');
    await roster.addDoublesPair('Borys Beta', 'Bartek Beta', 'Beta Jastrzębie');

    // 3. Confirm Attendance
    await roster.confirmAllAttendance();

    // 4. Start Tournament
    await roster.startTournament();

    // 5. Open First Match Scorer
    const matchHref = await roster.getFirstMatchHref(tournamentId);
    await scorer.goto(matchHref);

    // 6. Verify Doubles Team details in Scorer
    // Should display team names and player pairs
    await expect(page.getByText('Alfa Orły').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('Adam Alfa').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('Beta Jastrzębie').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('Borys Beta').first()).toBeVisible({ timeout: 10_000 });

    // 7. Verify Scoring in Doubles Match
    // Record throw for Team 1
    await scorer.enterScoreViaKeyboard('100');
    // Team 1 remaining score drops from 501 to 401
    await expect(page.locator('text=401').first()).toBeVisible({ timeout: 5_000 });

    // Record throw for Team 2
    await scorer.enterScoreViaKeyboard('60');
    // Team 2 remaining score drops from 501 to 441
    await expect(page.locator('text=441').first()).toBeVisible({ timeout: 5_000 });
  });
});
