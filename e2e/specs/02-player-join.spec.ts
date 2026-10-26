import { test, expect } from '../fixtures/test-base';
import { cleanupTestTournaments, getTournamentSlug } from '../fixtures/seed';

test.describe('Player Self-Registration Flow (/join/[slug])', () => {
  test.beforeEach(async () => {
    await cleanupTestTournaments();
  });

  test.afterAll(async () => {
    await cleanupTestTournaments();
  });

  test('allows an unauthenticated player to join a tournament via public slug', async ({
    tournamentWizard,
    tournamentRoster,
    browser,
    page: organizerPage,
  }) => {
    const tournamentName = `E2E Turniej Otwarty ${Date.now()}`;

    // 1. Organizer creates a tournament
    const tournamentId = await tournamentWizard.createTournament({
      name: tournamentName,
    });
    const slug = await getTournamentSlug(tournamentId);
    expect(slug).toBeTruthy();

    // 2. An anonymous player joins from an unauthenticated context
    const playerContext = await browser.newContext({
      viewport: { width: 390, height: 844 }, // Mobile viewport (iPhone 14)
    });
    const playerPage = await playerContext.newPage();

    await playerPage.goto(`/join/${slug}`);
    await playerPage.waitForSelector('#nickname', { state: 'visible' });

    // Fill nickname and submit registration form
    const playerNickname = 'Gracz Samodzielny';
    await playerPage.locator('#nickname').fill(playerNickname);
    await playerPage.locator('form button[type="submit"]').click();

    // Player sees lobby confirmation screen
    await expect(playerPage.getByText(playerNickname, { exact: true }).first()).toBeVisible({ timeout: 10_000 });

    // 3. Organizer verifies player is immediately visible in the roster
    await tournamentRoster.gotoRoster(tournamentId);
    await expect(organizerPage.getByText(playerNickname, { exact: true }).first()).toBeVisible({ timeout: 10_000 });

    await playerContext.close();
  });
});
