import type { Result } from '@/lib/result';
import type { JoinableTournament } from '@/domain/tournament/join';

export interface JoinedPlayer {
  id: string;
  nickname: string;
  seed_number: number | null;
  tournament_id: string;
}

export interface JoinRepository {
  findBySlug(slug: string): Promise<JoinableTournament | null>;
  countPlayers(tournamentId: string): Promise<number>;
  nicknameTaken(tournamentId: string, nickname: string): Promise<boolean>;
  addPlayer(tournamentId: string, nickname: string, seedNumber: number): Promise<Result<JoinedPlayer>>;
  removePlayer(tournamentId: string, playerId: string): Promise<Result<true>>;
}
