import { test, expect } from '../fixtures/test-base';
import {
  cleanupTestTournaments,
  cleanupTestLeagues,
  seedTestLeague,
  getAdminClient,
  TEST_ORGANIZER,
} from '../fixtures/seed';
import { TournamentWizardPage } from '../page-objects/TournamentWizardPage';

test.describe('Tournament Connected to Leagues Integration', () => {
  let organizerId: string;
  let leagueId: string;
  let seasonId: string;
  let leagueSlug: string;
  let tournamentId: string;

  test.beforeEach(async () => {
    await cleanupTestTournaments();
    await cleanupTestLeagues();

    const admin = getAdminClient();
    const { data: user } = await admin
      .from('profiles')
      .select('id')
      .eq('email', TEST_ORGANIZER.email)
      .single();

    organizerId = user!.id;

    const leagueData = await seedTestLeague(organizerId, `E2E Ekstraliga ${Date.now()}`, 'Sezon 1');
    leagueId = leagueData.leagueId;
    seasonId = leagueData.seasonId;

    const { data } = await admin.from('leagues').select('slug').eq('id', leagueId).single();
    leagueSlug = data!.slug;
  });

  test.afterEach(async () => {
    await cleanupTestTournaments();
    await cleanupTestLeagues();
  });

  test('creates tournament linked to a league season and verifies public league schedule reflects it', async ({
    page,
  }) => {
    const wizard = new TournamentWizardPage(page);
    const tournamentName = `E2E Turniej Kolejki ${Date.now()}`;

    // 1. Open tournament creation wizard
    await wizard.goto();
    await wizard.fillTournamentName(tournamentName);

    // 2. Toggle "Link to league" switch
    const leagueCheckbox = page.getByRole('checkbox', {
      name: /(Link tournament to a league season|Przypisz turniej do ligi)/i,
    });
    await expect(leagueCheckbox).toBeVisible({ timeout: 5_000 });
    await leagueCheckbox.click();

    // 3. Verify season select dropdown appears
    const seasonSelect = page.locator('#league-season-select');
    await expect(seasonSelect).toBeVisible({ timeout: 5_000 });

    // Select our seeded season
    await seasonSelect.selectOption(seasonId);

    // 4. Submit creation form
    await wizard.submit();

    // Extract tournament ID from URL
    const url = page.url();
    tournamentId = url.split('/').pop()!;
    expect(tournamentId).toBeTruthy();

    // 5. Verify tournament is persisted with league_season_id in database
    const admin = getAdminClient();
    const { data: tournRow } = await admin
      .from('tournaments')
      .select('league_season_id, round_number')
      .eq('id', tournamentId)
      .single();

    expect(tournRow).toBeTruthy();
    expect(tournRow?.league_season_id).toBe(seasonId);

    // 6. Navigate to public league page and verify tournament is listed in the schedule
    await page.goto(`/leagues/${leagueSlug}`);
    await page.waitForLoadState('domcontentloaded');

    await expect(page.getByText(tournamentName).first()).toBeVisible({ timeout: 10_000 });
  });
});
