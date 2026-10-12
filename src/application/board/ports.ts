import type { Result } from '@/lib/result';

export interface BoardAccessRecord {
  id: string;
  tournamentId: string;
  boardNumber: number;
  pin: string | null;
  pinVersion: number | null;
  sessionToken: string | null;
}

export interface BoardOwnershipRecord {
  id: string;
  tournamentId: string;
  pinVersion: number | null;
  organizerId: string | null;
}

export interface BoardAccessRepository {
  findForVerification(boardId: string): Promise<BoardAccessRecord | null>;
  findWithOrganizer(boardId: string): Promise<BoardOwnershipRecord | null>;
  setPin(boardId: string, pin: string): Promise<void>;
  setSessionToken(boardId: string, token: string): Promise<void>;
  rotateCredentials(
    boardId: string,
    credentials: { pin: string; pinVersion: number; sessionToken: string; now: string }
  ): Promise<Result<true>>;
}

export interface BoardAccessDeps {
  boards: BoardAccessRepository;
  clock: { now(): string };
  random: () => number;
  newToken: () => string;
}
