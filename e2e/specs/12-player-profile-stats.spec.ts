import { test, expect } from '../fixtures/test-base';
import { cleanupTestTournaments, getAdminClient, seedTestPlayer } from '../fixtures/seed';
import { TournamentWizardPage } from '../page-objects/TournamentWizardPage';
import { TournamentRosterPage } from '../page-objects/TournamentRosterPage';
import { MatchScorerPage } from '../page-objects/MatchScorerPage';

test.describe('Player Profile Career Statistics Verification', () => {
  let tournamentId: string;
  let playerUserId: string;

  test.beforeEach(async () => {
    await cleanupTestTournaments();
  });

  test.afterEach(async () => {
    if (tournamentId) {
      await cleanupTestTournaments();
    }
  });

  test('verifies live match scoring accurately aggregates and displays career stats (180s, checkout, win rate, 3-dart average) in player profile', async ({
    page,
  }) => {
    const wizard = new TournamentWizardPage(page);
    const roster = new TournamentRosterPage(page);
    const scorer = new MatchScorerPage(page);

    // 1. Seed dedicated test player user
    const playerUser = await seedTestPlayer(
      `stats-player-${Date.now()}@dartify.test`,
      'Password123!',
      'Stats Ace Player'
    );
    playerUserId = playerUser.userId;

    // 2. Create Tournament with 1 leg to win for decisive checkout
    await wizard.goto();
    await wizard.fillTournamentName(`E2E Career Stats ${Date.now()}`);
    await wizard.selectLegsToWin(1);
    await wizard.submit();

    const url = page.url();
    tournamentId = url.split('/').pop()!;
    expect(tournamentId).toBeTruthy();

    // 3. Add players to roster
    await roster.gotoRoster(tournamentId);
    await roster.addPlayer('Stats Ace Player');
    await roster.addPlayer('Opponent Contender');

    // Link Player 1 to our seeded player user_id in the database
    const admin = getAdminClient();
    const { error: updateErr } = await admin
      .from('players')
      .update({ user_id: playerUserId })
      .eq('tournament_id', tournamentId)
      .eq('nickname', 'Stats Ace Player');
    expect(updateErr).toBeNull();

    // 4. Confirm attendance and start tournament
    await roster.confirmAllAttendance();
    await roster.startTournament();

    // 5. Open live match in scorer
    const matchHref = await roster.getFirstMatchHref(tournamentId);
    expect(matchHref).toBeTruthy();
    await scorer.goto(matchHref);

    // Initial starting score 501
    await expect(page.getByText('501').first()).toBeVisible({ timeout: 10_000 });

    // 6. Play the match with high scores & checkout:
    // Turn 1 (P1): scores 180 (drops to 321)
    await scorer.enterScoreViaKeyboard('180');
    await expect(page.getByText('321').first()).toBeVisible({ timeout: 5_000 });

    // Turn 2 (P2): scores 40 (drops to 461)
    await scorer.enterScoreViaKeyboard('40');
    await expect(page.getByText('461').first()).toBeVisible({ timeout: 5_000 });

    // Turn 3 (P1): scores 180 (drops to 141)
    await scorer.enterScoreViaKeyboard('180');
    await expect(page.getByText('141').first()).toBeVisible({ timeout: 5_000 });

    // Turn 4 (P2): scores 40 (drops to 421)
    await scorer.enterScoreViaKeyboard('40');
    await expect(page.getByText('421').first()).toBeVisible({ timeout: 5_000 });

    // Turn 5 (P1): scores 141 checkout to win leg & match! (501 in 9 darts / 3 turns)
    await scorer.enterScoreViaKeyboard('141');

    // 7. Verify match victory overlay appears
    const victoryHeading = page.getByText(/Victory|Zwycięstwo/i).first();
    await expect(victoryHeading).toBeVisible({ timeout: 10_000 });

    // Finalize match via victory overlay return button
    const returnBtn = page.getByRole('button', {
      name: /(Return|Powrót)/i,
    }).first();
    await returnBtn.click();

    // 8. Navigate to the player profile stats tab
    await page.goto(`/player/${playerUserId}?tab=stats`);
    await page.waitForLoadState('domcontentloaded');

    // 9. Assert on Player Profile Career Statistics:
    // - 180s Milestone: P1 threw two 180s -> value must be 2
    const milestone180Card = page.locator('div, section').filter({
      hasText: /180s/i,
    }).filter({
      hasText: '2',
    }).first();
    await expect(milestone180Card).toBeVisible({ timeout: 10_000 });

    // - Highest Checkout Milestone: P1 finished on 141 -> value must be 141
    const highestCheckoutCard = page.locator('div, section').filter({
      hasText: /(Highest Checkout|Najwyższy finisz|Najwyższy checkout)/i,
    }).filter({
      hasText: '141',
    }).first();
    await expect(highestCheckoutCard).toBeVisible({ timeout: 5_000 });

    // - Win Rate: 1 match played, 1 match won -> 100%
    const winRateCard = page.locator('div, section').filter({
      hasText: /(Win Rate|Skuteczność)/i,
    }).filter({
      hasText: '100%',
    }).first();
    await expect(winRateCard).toBeVisible({ timeout: 5_000 });

    // - 3-Dart Average: 501 points / 3 turns = 167.0
    await expect(page.getByText(/167(\.0)?/).first()).toBeVisible({ timeout: 5_000 });
  });
});
