import { test, expect } from '../fixtures/test-base';
import { cleanupTestTournaments, getAdminClient } from '../fixtures/seed';
import { TournamentWizardPage } from '../page-objects/TournamentWizardPage';
import { TournamentRosterPage } from '../page-objects/TournamentRosterPage';

test.describe('Group Stages with Uneven Players', () => {
  let tournamentId: string;

  test.beforeEach(async () => {
    await cleanupTestTournaments();
  });

  test.afterEach(async () => {
    if (tournamentId) {
      await cleanupTestTournaments();
    }
  });

  test('generates balanced round-robin matches and standings matrices for uneven player distribution across groups', async ({
    page,
  }) => {
    const wizard = new TournamentWizardPage(page);
    const roster = new TournamentRosterPage(page);

    // 1. Create a tournament with Group Stage format (max players 8 -> 2 groups)
    await wizard.goto();
    await wizard.fillTournamentName(`E2E Uneven Groups ${Date.now()}`);
    await wizard.selectMaxPlayers(8);
    await wizard.selectGroupStageFormat();
    await wizard.submit();

    const url = page.url();
    tournamentId = url.split('/').pop()!;
    expect(tournamentId).toBeTruthy();

    // 2. Add 7 players (uneven across 2 groups: 4 in Group A, 3 in Group B)
    const playerNames = [
      'Gracz Alfa',
      'Gracz Beta',
      'Gracz Gamma',
      'Gracz Delta',
      'Gracz Epsilon',
      'Gracz Dzeta',
      'Gracz Eta',
    ];

    await roster.gotoRoster(tournamentId);
    for (const name of playerNames) {
      await roster.addPlayer(name);
    }

    // 3. Confirm attendance for all 7 players
    await roster.confirmAllAttendance();

    // 4. Start the tournament
    await roster.startTournament();

    // 5. Navigate to Viewer tab (Brackets & Groups display)
    await page.goto(`/dashboard/tournaments/${tournamentId}?tab=viewer`);
    await page.waitForLoadState('domcontentloaded');

    // 6. Verify Group A and Group B matrices are rendered
    const groupAHeading = page.getByText(/(Group A|Grupa A)/i).first();
    const groupBHeading = page.getByText(/(Group B|Grupa B)/i).first();

    await expect(groupAHeading).toBeVisible({ timeout: 10_000 });
    await expect(groupBHeading).toBeVisible({ timeout: 10_000 });

    // Verify all 7 players appear in the group stage view
    for (const name of playerNames) {
      await expect(page.getByText(name).first()).toBeVisible({ timeout: 5_000 });
    }

    // 7. Verify Database match structure:
    // 3 players in Group 1 -> 3 round-robin matches (3*(3-1)/2 = 3)
    // 4 players in Group 2 -> 6 round-robin matches (4*(4-1)/2 = 6)
    const admin = getAdminClient();
    const { data: matches, error } = await admin
      .from('matches')
      .select('id, group_number, phase_index')
      .eq('tournament_id', tournamentId);

    expect(error).toBeNull();
    expect(matches).toBeTruthy();

    const group1Matches = matches!.filter((m) => m.group_number === 1);
    const group2Matches = matches!.filter((m) => m.group_number === 2);

    expect(group1Matches.length).toBe(3);
    expect(group2Matches.length).toBe(6);
    expect(matches!.length).toBeGreaterThanOrEqual(9);
  });
});
