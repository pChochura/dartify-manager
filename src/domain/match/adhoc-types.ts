export type AdHocGameMode =
  | '501'
  | '301'
  | '701'
  | 'cricket_standard'
  | 'cricket_cutthroat';

export type AdHocOpponentType = 'pass_and_play' | 'bot';

export interface AdHocPlayer {
  id: string;
  name: string;
  isBot: boolean;
  botLevel?: number;
  registeredUserId?: string | null;
}

export interface AdHocMatchConfig {
  id: string;
  gameMode: AdHocGameMode;
  legsToWin: number;
  startingScore: number;
  opponentType: AdHocOpponentType;
  player1: AdHocPlayer;
  player2: AdHocPlayer;
  starterPlayerId: string;
  createdAt: string;
}
