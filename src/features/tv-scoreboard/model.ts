import type { Database } from '@/types/database';
import type { BracketRound } from '@/domain/tournament/tv-view';

type TournamentRow = Database['public']['Tables']['tournaments']['Row'];
type PlayerRow = Database['public']['Tables']['players']['Row'];
type BoardRow = Database['public']['Tables']['boards']['Row'];
type MatchRow = Database['public']['Tables']['matches']['Row'];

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
  queuedMatches: MatchRow[];
  activeBoardsCount: number;
  finalMatch: MatchRow | undefined;
  championPlayer: PlayerRow | null | undefined;
  joinUrl: string;
  origin: string;
  getRoundTitle: (round: number, phaseIndex?: number) => string;
  bracketCardPadding: string;
  bracketNameFontSize: string;
  bracketScoreFontSize: string;
}
