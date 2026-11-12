import type { Result } from '@/lib/result';
import type { JoinableTournament } from '@/domain/tournament/join';
import type { RegistrationData } from '@/domain/tournament/registration-fields';

export interface JoinedPlayer {
  id: string;
  nickname: string;
  seed_number: number | null;
  tournament_id: string;
  user_id?: string | null;
  check_in_status?: string | null;
  fee_paid?: boolean | null;
  registration_data?: RegistrationData | null;
  team_name?: string | null;
  team_player1_name?: string | null;
  team_player2_name?: string | null;
  team_player1_user_id?: string | null;
  team_player2_user_id?: string | null;
  is_unpaired?: boolean | null;
}

export interface JoinPlayerExtra {
  teamName?: string | null;
  teamPlayer1Name?: string | null;
  teamPlayer2Name?: string | null;
  teamPlayer1UserId?: string | null;
  teamPlayer2UserId?: string | null;
  isUnpaired?: boolean;
}

export interface JoinProfileIdentity {
  fullName: string;
  nickname: string | null;
}

export interface TournamentSessionStatusQuery {
  tournamentId: string;
  playerId?: string;
}

export interface TournamentSessionStatusResult {
  tournamentId: string;
  isActive: boolean;
  status: 'active' | 'completed' | 'trashed' | 'not_found' | 'cancelled';
  actualStatus?: string;
  tournamentName?: string;
  tournamentSlug?: string;
}

export interface JoinRepository {
  findBySlug(slug: string): Promise<JoinableTournament | null>;
  countPlayers(tournamentId: string, filterMode?: 'all' | 'complete_only' | 'player_slots'): Promise<number>;
  nicknameTaken(tournamentId: string, nickname: string, excludePlayerId?: string): Promise<boolean>;
  addPlayer(
    tournamentId: string,
    nickname: string,
    seedNumber: number,
    registrationData?: RegistrationData,
    userId?: string | null,
    extra?: JoinPlayerExtra
  ): Promise<Result<JoinedPlayer>>;
  updatePlayer(
    tournamentId: string,
    playerId: string,
    nickname: string,
    registrationData?: RegistrationData,
    extra?: Partial<JoinPlayerExtra>
  ): Promise<Result<JoinedPlayer>>;
  removePlayer(tournamentId: string, playerId: string): Promise<Result<true>>;
  syncProfileIdentity(userId: string, identity: JoinProfileIdentity): Promise<void>;
  checkTournamentsActiveStatus(queries: TournamentSessionStatusQuery[]): Promise<TournamentSessionStatusResult[]>;
}
