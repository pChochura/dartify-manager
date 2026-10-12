import { authorizeOrganizer, planPinRotation, planPinVerification } from '@/domain/board/pin';
import { err, ok, type Result } from '@/lib/result';
import type { BoardAccessDeps } from './ports';

export interface BoardAccessGrant {
  boardNumber: number;
  tournamentId: string;
  pinVersion: number;
  /** Token the caller should persist (e.g. in a cookie); null when none applies. */
  sessionToken: string | null;
}

export async function verifyBoardPin(
  deps: BoardAccessDeps,
  boardId: string,
  enteredPin: string
): Promise<Result<BoardAccessGrant>> {
  if (!boardId || !enteredPin) return err('invalid_input', 'Enter board PIN code.');

  const board = await deps.boards.findForVerification(boardId);
  if (!board) return err('not_found', 'Specified board not found.');

  const outcome = planPinVerification(
    { pin: board.pin, pinVersion: board.pinVersion, sessionToken: board.sessionToken },
    enteredPin,
    deps.random
  );

  if (outcome.kind === 'pin_generated') {
    await deps.boards.setPin(boardId, outcome.pin);
    if (!outcome.granted) return err('unauthorized', 'Station PIN was generated in organizer dashboard.');
    return ok({ boardNumber: board.boardNumber, tournamentId: board.tournamentId, pinVersion: 1, sessionToken: null });
  }

  if (outcome.kind === 'denied') return err('unauthorized', 'Invalid station PIN.');

  let sessionToken = outcome.sessionToken;
  if (outcome.needsNewSessionToken) {
    sessionToken = deps.newToken();
    await deps.boards.setSessionToken(boardId, sessionToken);
  }

  return ok({
    boardNumber: board.boardNumber,
    tournamentId: board.tournamentId,
    pinVersion: outcome.pinVersion,
    sessionToken,
  });
}

export async function regenerateBoardPin(
  deps: BoardAccessDeps,
  organizerId: string,
  boardId: string
): Promise<Result<{ pin: string; pinVersion: number; tournamentId: string }>> {
  const board = await deps.boards.findWithOrganizer(boardId);
  if (!board) return err('not_found', 'Board not found.');

  const authorized = authorizeOrganizer(board.organizerId, organizerId);
  if (!authorized.ok) return authorized;

  const rotation = planPinRotation(board.pinVersion, deps.random);
  const saved = await deps.boards.rotateCredentials(boardId, {
    ...rotation,
    sessionToken: deps.newToken(),
    now: deps.clock.now(),
  });
  if (!saved.ok) return saved;

  return ok({ ...rotation, tournamentId: board.tournamentId });
}
