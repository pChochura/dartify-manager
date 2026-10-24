// Pure TypeScript domain logic for 2v2 doubles throwing rotation and team names.
// ZERO imports from React, Next.js, or Supabase.

export type DoublesRotationMode = 'leg_reset' | 'continuous';

export interface DoublesPairMembers {
  player1Name: string;
  player2Name: string;
}

export interface DoublesActiveTurnInput {
  team1Id: string;
  team2Id: string;
  starterTeamId: string | null;
  legNumber: number;
  throwsInCurrentLeg: number;
  cumulativeMatchThrows?: number;
  rotationMode?: DoublesRotationMode;
  pair1: DoublesPairMembers;
  pair2: DoublesPairMembers;
}

export interface DoublesTurnState {
  activeTeamId: string;
  activeSlot: 1 | 2;
  activePlayerName: string;
  nextTeamId: string;
  nextSlot: 1 | 2;
  nextPlayerName: string;
  roundNumber: number;
}

/**
 * Determines which team starts a given leg.
 * Defaults to alternating legs starting with starterTeamId (or team1Id).
 */
export function getLegStartingTeamId(
  team1Id: string,
  team2Id: string,
  starterTeamId: string | null,
  legNumber: number
): string {
  const matchStarter = starterTeamId || team1Id;
  const matchOpponent = matchStarter === team1Id ? team2Id : team1Id;
  return legNumber % 2 === 1 ? matchStarter : matchOpponent;
}

/**
 * Determines the active and next throwers for a 2v2 doubles match.
 */
export function getDoublesActiveTurn(input: DoublesActiveTurnInput): DoublesTurnState {
  const {
    team1Id,
    team2Id,
    starterTeamId,
    legNumber,
    throwsInCurrentLeg,
    cumulativeMatchThrows = 0,
    rotationMode = 'leg_reset',
    pair1,
    pair2,
  } = input;

  const legStartingTeamId = getLegStartingTeamId(team1Id, team2Id, starterTeamId, legNumber);
  const otherTeamId = legStartingTeamId === team1Id ? team2Id : team1Id;

  // Function to compute team, slot, and player name at a specific throw index
  const resolveThrower = (tInLeg: number, tCumulative: number) => {
    const isStarterTurn = tInLeg % 2 === 0;
    const teamId = isStarterTurn ? legStartingTeamId : otherTeamId;
    const isTeam1 = teamId === team1Id;
    const pair = isTeam1 ? pair1 : pair2;

    let slot: 1 | 2 = 1;

    if (rotationMode === 'continuous') {
      // Continuous rotation: derived from cumulative visits for this team
      const teamVisitIndex = Math.floor(tCumulative / 2);
      slot = teamVisitIndex % 2 === 0 ? 1 : 2;
    } else {
      // WDF / DRA Standard (leg_reset):
      // Each leg resets so the starting team's lead thrower (Slot 1) throws first.
      const teamVisitIndex = Math.floor(tInLeg / 2);
      slot = teamVisitIndex % 2 === 0 ? 1 : 2;
    }

    const playerName = slot === 1 ? pair.player1Name : pair.player2Name;
    return { teamId, slot, playerName };
  };

  const current = resolveThrower(throwsInCurrentLeg, cumulativeMatchThrows);
  const next = resolveThrower(throwsInCurrentLeg + 1, cumulativeMatchThrows + 1);

  // Round number: each round consists of 1 visit for each of the 2 teams (2 throws total)
  const roundNumber = Math.floor(throwsInCurrentLeg / 2) + 1;

  return {
    activeTeamId: current.teamId,
    activeSlot: current.slot,
    activePlayerName: current.playerName,
    nextTeamId: next.teamId,
    nextSlot: next.slot,
    nextPlayerName: next.playerName,
    roundNumber,
  };
}

/**
 * Calculates previous turn state for an undo action.
 */
export function getDoublesPreviousTurn(input: DoublesActiveTurnInput): DoublesTurnState {
  const prevThrowsInLeg = Math.max(0, input.throwsInCurrentLeg - 1);
  const prevCumulative = Math.max(0, (input.cumulativeMatchThrows ?? 0) - 1);

  return getDoublesActiveTurn({
    ...input,
    throwsInCurrentLeg: prevThrowsInLeg,
    cumulativeMatchThrows: prevCumulative,
  });
}

/**
 * Generates the standard default pair name if no custom name is provided.
 */
export function generateDefaultTeamName(player1Name: string, player2Name: string): string {
  const p1 = player1Name.trim() || 'Player 1';
  const p2 = player2Name.trim() || 'Player 2';
  return `${p1} / ${p2}`;
}

/**
 * Resolves the display name for a participant pair.
 */
export function resolveTeamDisplayName(
  teamName: string | null | undefined,
  player1Name: string | null | undefined,
  player2Name: string | null | undefined,
  isUnpaired = false
): string {
  const trimmedTeamName = teamName?.trim();
  if (trimmedTeamName) return trimmedTeamName;

  const p1 = player1Name?.trim();
  const p2 = player2Name?.trim();

  if (isUnpaired || !p2) {
    return p1 ? `${p1}` : 'Free Agent';
  }

  return generateDefaultTeamName(p1 || 'Player 1', p2);
}
