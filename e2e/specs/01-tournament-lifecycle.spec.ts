import { test, expect } from '../fixtures/test-base';
import { cleanupTestTournaments } from '../fixtures/seed';

test.describe('Tournament Lifecycle (E2E Golden Path)', () => {
  let createdTournamentId: string | null = null;

  test.beforeEach(async () => {
    await cleanupTestTournaments();
  });

  test.afterAll(async () => {
    await cleanupTestTournaments();
  });

  test('creates tournament, adds participants, confirms roster, and launches bracket', async ({
    tournamentWizard,
    tournamentRoster,
    matchScorer,
    page,
  }) => {
    const tournamentName = `E2E Mistrzostwa ${Date.now()}`;

    // 1. Create tournament
    console.log('[E2E] Step 1: Creating tournament...');
    createdTournamentId = await tournamentWizard.createTournament({
      name: tournamentName,
    });
    console.log('[E2E] Step 1 complete. Tournament ID:', createdTournamentId);
    expect(createdTournamentId).toBeTruthy();

    // 2. Open roster tab and add 4 players
    console.log('[E2E] Step 2: Going to roster...');
    await tournamentRoster.gotoRoster(createdTournamentId);
    console.log('[E2E] Step 2: Adding players...');
    await tournamentRoster.addPlayers(['Gracz Alpha', 'Gracz Beta', 'Gracz Gamma', 'Gracz Delta']);
    console.log('[E2E] Step 2 complete: Players added.');

    // 3. Confirm all players attendance
    console.log('[E2E] Step 3: Confirming attendance...');
    await tournamentRoster.confirmAllAttendance();
    console.log('[E2E] Step 3 complete.');

    // 4. Start tournament and generate bracket
    console.log('[E2E] Step 4: Starting tournament...');
    await tournamentRoster.startTournament();
    console.log('[E2E] Step 4 complete: Tournament started.');

    // 5. Open the first match from the bracket
    console.log('[E2E] Step 5: Getting first match...');
    const firstMatchHref = await tournamentRoster.getFirstMatchHref(createdTournamentId);
    console.log('[E2E] Step 5: Match href:', firstMatchHref);
    expect(firstMatchHref).toContain('/match/');

    // 6. Enter match scoring interface
    console.log('[E2E] Step 6: Going to match scorer...');
    await matchScorer.goto(firstMatchHref);

    // Enter a score via physical keyboard
    console.log('[E2E] Step 6: Typing score 100...');
    await matchScorer.enterScoreViaKeyboard('100');

    // Enter next score via keypad
    console.log('[E2E] Step 6: Keypad score 60...');
    await matchScorer.enterScoreViaKeypad('60');

    // Verify Undo works
    console.log('[E2E] Step 6: Undoing...');
    await matchScorer.undoLastThrow();
    console.log('[E2E] Test complete!');
  });
});
