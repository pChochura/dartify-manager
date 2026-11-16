import { describe, expect, it } from 'vitest';
import { getTournamentPodium, extractPlayerPhotoUrl } from './podium';
import { matchRow, playerRow } from './test-fixtures';
import { createTournamentPhase } from './phases';

describe('getTournamentPodium', () => {
  const p1 = playerRow('p1', { nickname: 'Alice' });
  const p2 = playerRow('p2', { nickname: 'Bob' });
  const p3 = playerRow('p3', { nickname: 'Charlie' });
  const p4 = playerRow('p4', { nickname: 'Dave' });

  it('extracts top 4 podium positions for single elimination bracket with joint 3rd place', () => {
    // Semifinal 1: Alice beats Charlie 3:1
    const semi1 = matchRow({
      id: 'm-semi1',
      round: 1,
      match_order: 1,
      phase_index: 0,
      player1_id: 'p1',
      player2_id: 'p3',
      player1_legs_won: 3,
      player2_legs_won: 1,
      winner_id: 'p1',
      status: 'completed',
    });

    // Semifinal 2: Bob beats Dave 3:2
    const semi2 = matchRow({
      id: 'm-semi2',
      round: 1,
      match_order: 2,
      phase_index: 0,
      player1_id: 'p2',
      player2_id: 'p4',
      player1_legs_won: 3,
      player2_legs_won: 2,
      winner_id: 'p2',
      status: 'completed',
    });

    // Final: Alice beats Bob 5:4
    const finalMatch = matchRow({
      id: 'm-final',
      round: 2,
      match_order: 1,
      phase_index: 0,
      player1_id: 'p1',
      player2_id: 'p2',
      player1_legs_won: 5,
      player2_legs_won: 4,
      winner_id: 'p1',
      status: 'completed',
    });

    const phases = [createTournamentPhase('single_elimination', 4, 0)];
    const podium = getTournamentPodium([semi1, semi2, finalMatch], [p1, p2, p3, p4], phases);

    expect(podium.champion?.player.id).toBe('p1');
    expect(podium.champion?.rank).toBe(1);
    expect(podium.champion?.placeKey).toBe('champion');
    expect(podium.champion?.legsWon).toBe(5);
    expect(podium.champion?.legsLost).toBe(4);

    expect(podium.runnerUp?.player.id).toBe('p2');
    expect(podium.runnerUp?.rank).toBe(2);
    expect(podium.runnerUp?.placeKey).toBe('runnerUp');
    expect(podium.runnerUp?.legsWon).toBe(4);
    expect(podium.runnerUp?.legsLost).toBe(5);

    expect(podium.thirdA?.player.id).toBe('p3');
    expect(podium.thirdA?.rank).toBe(3);
    expect(podium.thirdA?.placeKey).toBe('thirdPlace');

    expect(podium.thirdB?.player.id).toBe('p4');
    expect(podium.thirdB?.rank).toBe(3);
    expect(podium.thirdB?.placeKey).toBe('thirdPlace');

    expect(podium.all).toHaveLength(4);
  });

  it('handles 3rd place playoff match when present', () => {
    // Semifinals
    const semi1 = matchRow({
      id: 'm-semi1',
      round: 1,
      match_order: 1,
      player1_id: 'p1',
      player2_id: 'p3',
      winner_id: 'p1',
    });
    const semi2 = matchRow({
      id: 'm-semi2',
      round: 1,
      match_order: 2,
      player1_id: 'p2',
      player2_id: 'p4',
      winner_id: 'p2',
    });

    // Final (order 1)
    const finalMatch = matchRow({
      id: 'm-final',
      round: 2,
      match_order: 1,
      player1_id: 'p1',
      player2_id: 'p2',
      winner_id: 'p1',
    });

    // 3rd place playoff (round 2, order 2): Charlie beats Dave 3:0
    const playoff = matchRow({
      id: 'm-playoff',
      round: 2,
      match_order: 2,
      player1_id: 'p3',
      player2_id: 'p4',
      player1_legs_won: 3,
      player2_legs_won: 0,
      winner_id: 'p3',
      status: 'completed',
    });

    const phases = [createTournamentPhase('single_elimination', 4, 0)];
    const podium = getTournamentPodium([semi1, semi2, finalMatch, playoff], [p1, p2, p3, p4], phases);

    expect(podium.champion?.player.id).toBe('p1');
    expect(podium.runnerUp?.player.id).toBe('p2');
    expect(podium.thirdA?.player.id).toBe('p3');
    expect(podium.thirdA?.rank).toBe(3);
    expect(podium.thirdA?.placeKey).toBe('thirdPlace');
    expect(podium.thirdB?.player.id).toBe('p4');
    expect(podium.thirdB?.rank).toBe(4);
    expect(podium.thirdB?.placeKey).toBe('fourthPlace');
    expect(podium.hasPlayoff).toBe(true);
  });

  it('does not return podium when 3rd place playoff match is active or pending', () => {
    const semi1 = matchRow({
      id: 'm-semi-1',
      round: 1,
      match_order: 1,
      player1_id: 'p1',
      player2_id: 'p3',
      winner_id: 'p1',
      status: 'completed',
    });
    const semi2 = matchRow({
      id: 'm-semi-2',
      round: 1,
      match_order: 2,
      player1_id: 'p2',
      player2_id: 'p4',
      winner_id: 'p2',
      status: 'completed',
    });
    const finalMatch = matchRow({
      id: 'm-final',
      round: 2,
      match_order: 1,
      player1_id: 'p1',
      player2_id: 'p2',
      winner_id: 'p1',
      status: 'completed',
    });
    const playoffPending = matchRow({
      id: 'm-playoff',
      round: 2,
      match_order: 2,
      player1_id: 'p3',
      player2_id: 'p4',
      winner_id: null,
      status: 'in_progress',
    });

    const phases = [createTournamentPhase('single_elimination', 4, 0)];
    const pendingPodium = getTournamentPodium(
      [semi1, semi2, finalMatch, playoffPending],
      [p1, p2, p3, p4],
      phases
    );

    expect(pendingPodium.champion).toBeNull();
    expect(pendingPodium.runnerUp).toBeNull();
    expect(pendingPodium.thirdA).toBeNull();
    expect(pendingPodium.all).toEqual([]);
  });

  it('extracts top 4 from round robin group format', () => {
    const m1 = matchRow({
      id: 'm1',
      player1_id: 'p1',
      player2_id: 'p2',
      player1_legs_won: 3,
      player2_legs_won: 0,
      winner_id: 'p1',
      status: 'completed',
      group_number: 1,
    });
    const m2 = matchRow({
      id: 'm2',
      player1_id: 'p3',
      player2_id: 'p4',
      player1_legs_won: 3,
      player2_legs_won: 1,
      winner_id: 'p3',
      status: 'completed',
      group_number: 1,
    });

    const phases = [createTournamentPhase('round_robin', 4, 0)];
    const podium = getTournamentPodium([m1, m2], [p1, p2, p3, p4], phases);

    expect(podium.champion).not.toBeNull();
    expect(podium.all.length).toBeGreaterThanOrEqual(2);
  });

  it('does not return champion when tournament has groups + knockout and knockout matches are not yet played', () => {
    const m1 = matchRow({
      id: 'm1',
      player1_id: 'p1',
      player2_id: 'p2',
      player1_legs_won: 3,
      player2_legs_won: 0,
      winner_id: 'p1',
      status: 'completed',
      group_number: 1,
      phase_index: 0,
    });
    const phases = [
      createTournamentPhase('groups', 4, 0),
      createTournamentPhase('single_elimination', 2, 1),
    ];
    const podium = getTournamentPodium([m1], [p1, p2, p3, p4], phases);
    expect(podium.champion).toBeNull();
  });

  it('does not declare podium champion in round robin while matches are still pending', () => {
    const m1 = matchRow({
      id: 'm1',
      player1_id: 'p1',
      player2_id: 'p2',
      status: 'pending',
      group_number: 1,
      phase_index: 0,
    });
    const phases = [createTournamentPhase('round_robin', 4, 0)];
    const podium = getTournamentPodium([m1], [p1, p2, p3, p4], phases);
    expect(podium.champion).toBeNull();
  });

  it('does not declare podium champion while repeat final is pending in double elimination', () => {
    const gf = matchRow({
      id: 'gf',
      round: 3,
      player1_id: 'p1',
      player2_id: 'p2',
      winner_id: 'p2',
      status: 'completed',
    });
    const rfPending = matchRow({
      id: 'rf',
      round: 4,
      player1_id: 'p1',
      player2_id: 'p2',
      winner_id: null,
      status: 'pending',
    });

    const phases = [createTournamentPhase('double_elimination', 4, 0)];
    const pendingPodium = getTournamentPodium([gf, rfPending], [p1, p2, p3, p4], phases);
    expect(pendingPodium.champion).toBeNull();
    expect(pendingPodium.runnerUp).toBeNull();

    const rfCompleted = { ...rfPending, status: 'completed' as const, winner_id: 'p2' };
    const finishedPodium = getTournamentPodium([gf, rfCompleted], [p1, p2, p3, p4], phases);
    expect(finishedPodium.champion?.player.id).toBe('p2');
    expect(finishedPodium.runnerUp?.player.id).toBe('p1');
  });

  it('extracts player photo / avatar URL from registration data', () => {
    const playerWithPhoto = playerRow('p-photo', {
      registration_data: { photo_url: 'https://example.com/avatar.jpg' },
    });
    const playerNoPhoto = playerRow('p-none', {
      registration_data: {},
    });

    expect(extractPlayerPhotoUrl(playerWithPhoto)).toBe('https://example.com/avatar.jpg');
    expect(extractPlayerPhotoUrl(playerNoPhoto)).toBeNull();
  });
});
