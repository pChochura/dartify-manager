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
}

export interface JoinRepository {
  findBySlug(slug: string): Promise<JoinableTournament | null>;
  countPlayers(tournamentId: string): Promise<number>;
  nicknameTaken(tournamentId: string, nickname: string, excludePlayerId?: string): Promise<boolean>;
  addPlayer(
    tournamentId: string,
    nickname: string,
    seedNumber: number,
    registrationData?: RegistrationData,
    userId?: string | null
  ): Promise<Result<JoinedPlayer>>;
  updatePlayer(
    tournamentId: string,
    playerId: string,
    nickname: string,
    registrationData?: RegistrationData
  ): Promise<Result<JoinedPlayer>>;
  removePlayer(tournamentId: string, playerId: string): Promise<Result<true>>;
}
