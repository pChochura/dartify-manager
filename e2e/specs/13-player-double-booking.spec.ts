import { test, expect } from '../fixtures/test-base';
import { cleanupTestTournaments, getAdminClient } from '../fixtures/seed';
import { TournamentWizardPage } from '../page-objects/TournamentWizardPage';
import { TournamentRosterPage } from '../page-objects/TournamentRosterPage';

const DOUBLE_BOOKING_SQLSTATE = '23P01';

test.describe('Player double-booking protection', () => {
  let tournamentId: string;

  test.beforeEach(async () => {
    await cleanupTestTournaments();
  });

  test.afterEach(async () => {
    if (tournamentId) await cleanupTestTournaments();
  });

  test('database refuses to activate two matches that share a player, even concurrently', async ({ page }) => {
    const wizard = new TournamentWizardPage(page);
    const roster = new TournamentRosterPage(page);

    tournamentId = await wizard.createTournament({ name: `E2E Double Booking ${Date.now()}` });
    await roster.gotoRoster(tournamentId);
    await roster.addPlayers(['Alpha Thrower', 'Bravo Thrower', 'Charlie Thrower', 'Delta Thrower']);
    await roster.confirmAllAttendance();
    await roster.startTournament();

    const admin = getAdminClient();
    const { data: matches, error } = await admin
      .from('matches')
      .select('id, player1_id, player2_id')
      .eq('tournament_id', tournamentId)
      .not('player1_id', 'is', null)
      .not('player2_id', 'is', null)
      .order('round', { ascending: true })
      .order('match_order', { ascending: true });
    expect(error).toBeNull();
    expect(matches!.length).toBeGreaterThanOrEqual(2);

    const [matchA, matchB] = matches!;

    // Reset both matches to the queue, then make match B share a player with match A.
    for (const id of [matchA.id, matchB.id]) {
      const { error: resetErr } = await admin
        .from('matches')
        .update({ status: 'pending', board_id: null })
        .eq('id', id);
      expect(resetErr).toBeNull();
    }
    const { error: shareErr } = await admin
      .from('matches')
      .update({ player1_id: matchA.player1_id })
      .eq('id', matchB.id);
    expect(shareErr).toBeNull();

    // Fire both activations at once (rapid concurrent dispatch).
    const results = await Promise.all(
      [matchA.id, matchB.id].map((id) => admin.from('matches').update({ status: 'calling' }).eq('id', id))
    );

    const failures = results.filter((r) => r.error);
    expect(failures).toHaveLength(1);
    expect(failures[0].error!.code).toBe(DOUBLE_BOOKING_SQLSTATE);

    // Exactly one of the two matches is active; the sharing player is never in two.
    const { data: active } = await admin
      .from('matches')
      .select('id')
      .eq('tournament_id', tournamentId)
      .in('status', ['calling', 'in_progress'])
      .or(`player1_id.eq.${matchA.player1_id},player2_id.eq.${matchA.player1_id}`);
    expect(active).toHaveLength(1);

    // Moving the active match along (calling -> in_progress) is still allowed.
    const activeId = active![0].id;
    const { error: progressErr } = await admin.from('matches').update({ status: 'in_progress' }).eq('id', activeId);
    expect(progressErr).toBeNull();

    // The blocked match may start once the first one is finished.
    const blockedId = activeId === matchA.id ? matchB.id : matchA.id;
    await admin.from('matches').update({ status: 'completed' }).eq('id', activeId);
    const { error: retryErr } = await admin.from('matches').update({ status: 'calling' }).eq('id', blockedId);
    expect(retryErr).toBeNull();
  });
});
