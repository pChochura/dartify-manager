export interface NakkaPlayerDto {
  id: string;
  name: string;
  seed?: number;
  rating?: number;
}

export interface NakkaMatchDto {
  id: string;
  player1_id?: string;
  player2_id?: string;
  winner_id?: string;
  p1_legs?: number;
  p2_legs?: number;
  round?: number | string;
}

export interface NakkaTournamentDataDto {
  id: string;
  name?: string;
  title?: string;
  type?: string;
  format?: string;
  legs?: number;
  players?: NakkaPlayerDto[];
  members?: NakkaPlayerDto[];
  matches?: NakkaMatchDto[];
}

export interface NakkaTournamentApiResponse {
  result?: number;
  data?: {
    tournament?: NakkaTournamentDataDto;
    players?: NakkaPlayerDto[];
    members?: NakkaPlayerDto[];
    matches?: NakkaMatchDto[];
  } | NakkaTournamentDataDto;
  error?: string;
}

export interface NakkaImportPlayer {
  name: string;
  seed: number;
  rating?: number;
  nakkaId?: string;
}

export interface PlannedNakkaImport {
  tournamentId: string;
  name: string;
  format: '501' | '301';
  bracketType: 'single_elimination' | 'double_elimination' | 'round_robin';
  players: NakkaImportPlayer[];
  matchesCount: number;
}

export interface NakkaPlayerStats {
  nakkaId: string;
  name: string;
  threeDartAvg: number;
  firstNineAvg?: number;
  highestFinish?: number;
  oneEighties: number;
  oneForties?: number;
  oneHundreds?: number;
  totalLegsWon?: number;
  totalMatchesWon?: number;
}
