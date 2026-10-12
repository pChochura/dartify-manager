'use client';

import { useTranslations } from 'next-intl';
import type { Database } from '@/types/database';
import type { ThrowRow } from '@/app/match/actions';
import { ActiveMatchScreen } from './ActiveMatchScreen';
import { IdleStationScreen } from './IdleStationScreen';
import { PinLockScreen } from './PinLockScreen';
import type { Translator } from './model';
import { useBoardPinGate } from './useBoardPinGate';
import { useStationLiveData } from './useStationLiveData';

type BoardRow = Database['public']['Tables']['boards']['Row'];
type MatchRow = Database['public']['Tables']['matches']['Row'];
type PlayerRow = Database['public']['Tables']['players']['Row'];
type TournamentRow = Database['public']['Tables']['tournaments']['Row'];

interface BoardPanelClientProps {
  initialBoard: BoardRow;
  tournament: TournamentRow;
  initialMatch: MatchRow | null;
  initialPlayer1: PlayerRow | null;
  initialPlayer2: PlayerRow | null;
  initialThrows: ThrowRow[];
  isInitiallyUnlocked?: boolean;
  initialPinVersion?: number;
  isOrganizer?: boolean;
}

export function BoardPanelClient({
  initialBoard,
  tournament,
  initialMatch,
  initialPlayer1,
  initialPlayer2,
  initialThrows,
  isInitiallyUnlocked = false,
  initialPinVersion = 1,
  isOrganizer = false,
}: BoardPanelClientProps) {
  const t = useTranslations('Tournament.boardPanel') as unknown as Translator;

  const gate = useBoardPinGate({
    boardId: initialBoard.id,
    initialPinVersion,
    isOrganizer,
    isInitiallyUnlocked,
    invalidPinMessage: t('invalidPin'),
  });

  const live = useStationLiveData({
    initialBoard,
    initialMatch,
    initialPlayer1,
    initialPlayer2,
    initialThrows,
    onBoardUpdated: (updated) => gate.handleRemotePinVersion(updated.pin_version),
  });

  if (!gate.isUnlocked) {
    return (
      <PinLockScreen
        t={t}
        board={live.board}
        tournament={tournament}
        enteredPin={gate.enteredPin}
        pinError={gate.pinError}
        isVerifying={gate.isVerifying}
        isShaking={gate.isShaking}
        isPinRevoked={gate.isPinRevoked}
        onDigit={gate.addDigit}
        onDelete={gate.deleteDigit}
        onClear={gate.clearPin}
      />
    );
  }

  const { currentMatch } = live;
  if (currentMatch && (currentMatch.status === 'in_progress' || currentMatch.status === 'calling')) {
    return (
      <ActiveMatchScreen
        t={t}
        board={live.board}
        tournament={tournament}
        match={currentMatch}
        player1={live.player1}
        player2={live.player2}
        throws={live.throws}
        isStartingMatch={live.isStartingMatch}
        onStartMatch={live.startMatch}
        onMatchFinalized={live.finalizeMatch}
      />
    );
  }

  return (
    <IdleStationScreen
      t={t}
      board={live.board}
      tournament={tournament}
      currentMatch={currentMatch}
      onLock={gate.lockStation}
    />
  );
}
