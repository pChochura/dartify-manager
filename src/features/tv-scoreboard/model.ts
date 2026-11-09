import type { BracketRound } from '@/domain/tournament/tv-view';
import type { DoubleEliminationBracket } from '@/domain/tournament/bracket-view';
import type { TournamentPodium } from '@/domain/tournament/podium';
import type { PlayerTournamentStats } from '@/domain/tournament/tournament-stats';
import type { BoardRow, MatchRow, PlayerRow, ThrowRow, TournamentRow } from '@/types/rows';

export type Translator = (key: string, values?: Record<string, string | number>) => string;

/** Everything the TV views read; assembled once in the container so views stay presentational. */
export interface TvViewModel {
  t: Translator;
  tBracket: Translator;
  tournament: TournamentRow;
  players: PlayerRow[];
  boards: BoardRow[];
  matches: MatchRow[];
  playerMap: Map<string, PlayerRow>;
  boardMap: Map<string, BoardRow>;
  visibleBracketRounds: BracketRound[];
  doubleElimination?: DoubleEliminationBracket[];
  activePhaseIndex?: number;
  queuedMatches: MatchRow[];
  activeBoardsCount: number;
  finalMatch: MatchRow | undefined;
  thirdPlaceMatch?: MatchRow | null;
  championPlayer: PlayerRow | null | undefined;
  podium: TournamentPodium;
  winnerStats?: PlayerTournamentStats | null;
  allPlayerStats?: PlayerTournamentStats[];
  tournamentThrows?: ThrowRow[];
  joinUrl: string;
  origin: string;
  getRoundTitle: (round: number, phaseIndex?: number) => string;
  bracketCardPadding: string;
  bracketNameFontSize: string;
  bracketScoreFontSize: string;
  autoScroll?: boolean;
  isCastReceiver?: boolean;
  venueName?: string | null;
}
