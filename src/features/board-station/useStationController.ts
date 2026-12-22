'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createInitialMatchSession,
  reduceMatchSession,
  sessionThrowFromRow,
  sessionThrowToRow,
  sessionStateToMatchRow,
  type MatchSessionState,
} from '@/domain/match/session-engine';
import { calculateMatchLiveStats } from '@/domain/match/stats';
import { getCheckoutGuide } from '@/domain/tournament/checkouts';
import {
  appendScoreInput,
  evaluateScoreExpression,
  type ScoreInputMode,
} from '@/domain/match/scorer-expression';
import { getStartingScore, resolveMatchGameMode } from '@/domain/tournament/bracket-utils';
import {
  type CricketDart,
  reconstructCricketLegState,
  calculatePlayerMPR,
  isCricketMode,
  resolveCricketVariant,
} from '@/domain/match/cricket-engine';
import {
  getDoublesActiveTurn,
  type DoublesRotationMode,
  type DoublesTurnState,
} from '@/domain/match/doubles-rotation';
import { applyChange, applyMatchChange } from '@/domain/tournament/live-state';
import { createTournamentAuthToken } from '@/domain/tournament/password';
import { isTournamentDeviceAuthorized } from '@/lib/browser/tournament-auth-storage';
import { triggerHaptic } from '@/lib/audio/haptics';
import { getStationSessionId, getStationDeviceName } from '@/lib/browser/station-storage';
import {
  saveMatchSession,
  loadMatchSessionSync,
  deleteMatchSession,
} from '@/lib/browser/match-session-storage';
import {
  startMatchAction,
  syncMatchSnapshotAction,
  resetMatchScorerAction,
  finalizeMatchScorerAction,
  reopenMatchScorerAction,
  type ThrowRow,
  type SyncSnapshotPayload,
} from '@/app/match/actions';
import {
  subscribeToBoardsAndMatches,
  subscribeToStation,
  fetchBoardStationSnapshotClient,
  fetchMatchSnapshotClient,
  fetchTournamentLiveDataClient,
} from '@/lib/supabase/realtime';
import { useRealtimeFallbackPoll } from '@/hooks/useRealtimeFallbackPoll';
import { useScorerLanClient } from '@/lib/lan/useScorerLanClient';
import { useMatchKeyboardInput } from '@/features/match-scorer/useMatchKeyboardInput';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';

export type StationPhase = 'idle' | 'scoring' | 'completed';

export interface UseStationControllerOptions {
  initialBoard: BoardRow;
  tournament: TournamentRow;
  initialMatch: MatchRow | null;
  initialPlayer1: PlayerRow | null;
  initialPlayer2: PlayerRow | null;
  initialReferee?: PlayerRow | null;
  initialThrows: ThrowRow[];
  tournamentMatches?: MatchRow[];
  tournamentPlayers?: PlayerRow[];
  tournamentBoards?: BoardRow[];
  isInitiallyAuthorized?: boolean;
  isOrganizer?: boolean;
}

export function useStationController({
  initialBoard,
  tournament,
  initialMatch,
  initialPlayer1,
  initialPlayer2,
  initialReferee = null,
  initialThrows,
  tournamentMatches: initialTournamentMatches = [],
  tournamentPlayers: initialTournamentPlayers = [],
  tournamentBoards: initialTournamentBoards = [],
  isInitiallyAuthorized = false,
  isOrganizer = false,
}: UseStationControllerOptions) {
  const localSessionId = useMemo(() => getStationSessionId(), []);

  // Station core data
  const [board, setBoard] = useState<BoardRow>(initialBoard);
  const [currentMatch, setCurrentMatch] = useState<MatchRow | null>(initialMatch);
  const currentMatchRef = useRef(currentMatch);
  currentMatchRef.current = currentMatch;
  const [player1, setPlayer1] = useState<PlayerRow | null>(initialPlayer1);
  const [player2, setPlayer2] = useState<PlayerRow | null>(initialPlayer2);
  const [referee] = useState<PlayerRow | null>(initialReferee);
  const [tournamentMatches, setTournamentMatches] = useState<MatchRow[]>(initialTournamentMatches);
  const [tournamentPlayers, setTournamentPlayers] = useState<PlayerRow[]>(initialTournamentPlayers);
  const [tournamentBoards, setTournamentBoards] = useState<BoardRow[]>(initialTournamentBoards);

  useEffect(() => {
    if (initialTournamentMatches.length > 0) setTournamentMatches(initialTournamentMatches);
  }, [initialTournamentMatches]);

  useEffect(() => {
    if (initialTournamentPlayers.length > 0) setTournamentPlayers(initialTournamentPlayers);
  }, [initialTournamentPlayers]);

  useEffect(() => {
    if (initialTournamentBoards.length > 0) setTournamentBoards(initialTournamentBoards);
  }, [initialTournamentBoards]);

  // Local-first direct Wi-Fi P2P transport to Organizer's laptop
  const lanClient = useScorerLanClient({
    tournamentId: tournament.id,
    stationSessionId: localSessionId,
    stationName: getStationDeviceName(),
    boardNumber: board.board_number,
    boardId: board.id,
    matchId: currentMatch?.id ?? null,
    enabled: true,
  });
  const resolvedReferee = useMemo(() => {
    if (referee) return referee;
    if (!currentMatch?.referee_id || !tournamentPlayers.length) return null;
    return tournamentPlayers.find((p) => p.id === currentMatch.referee_id) ?? null;
  }, [referee, currentMatch?.referee_id, tournamentPlayers]);
  const [isAuthorized, setIsAuthorized] = useState<boolean>(() => {
    if (!tournament.password || isOrganizer || isInitiallyAuthorized) return true;
    const expectedToken = createTournamentAuthToken(tournament.id, tournament.password);
    return isTournamentDeviceAuthorized(tournament.id, expectedToken);
  });

  useEffect(() => {
    if (!tournament.password || isOrganizer) {
      setIsAuthorized(true);
      return;
    }
    const expectedToken = createTournamentAuthToken(tournament.id, tournament.password);
    if (isTournamentDeviceAuthorized(tournament.id, expectedToken)) {
      setIsAuthorized(true);
    }
  }, [tournament.id, tournament.password, isOrganizer]);

  // Sync state
  const [isSyncing, setIsSyncing] = useState(false);
  const [isOffline, setIsOffline] = useState(() => {
    return typeof navigator !== 'undefined' ? !navigator.onLine : false;
  });
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);
  const [isStartingMatch, setIsStartingMatch] = useState(false);
  const [isFinalizingMatch, setIsFinalizingMatch] = useState(false);
  const isFinalizingMatchRef = useRef(false);
  const [isPausedToIdle, setIsPausedToIdle] = useState(false);

  // Dialog / Overlays
  const [showBoardSwitcher, setShowBoardSwitcher] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showSwapScoresDialog, setShowSwapScoresDialog] = useState(false);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [showGroupStandings, setShowGroupStandings] = useState(false);

  // Alerts
  const [bustAlert, setBustAlert] = useState<{
    restoredScore: number;
    playerNickname: string;
  } | null>(null);

  const [legWonData, setLegWonData] = useState<{
    winnerName: string;
    legNumber: number;
    checkoutScore: number;
    p1Legs?: number;
    p2Legs?: number;
  } | null>(null);

  const [matchWonData, setMatchWonData] = useState<{
    winnerName: string;
    winnerId: string;
    p1Legs: number;
    p2Legs: number;
    checkoutScore?: number;
    legNumber?: number;
  } | null>(null);
  const matchWonDataRef = useRef(matchWonData);
  matchWonDataRef.current = matchWonData;

  const [drawTiebreakerData, setDrawTiebreakerData] = useState<{
    tiedScore: number;
    roundNumber: number;
  } | null>(null);

  const [doublePromptData, setDoublePromptData] = useState<{
    throwId: string;
    scoreBefore: number;
    playerNickname: string;
  } | null>(null);
  const [askDartsAtDouble, setAskDartsAtDouble] = useState<boolean>(() =>
    Boolean(tournament.ask_darts_at_double)
  );

  // Scorer Input Buffer (0ms latency)
  const [inputScore, setInputScore] = useState<string>('');
  const [inputColumn, setInputColumn] = useState<ScoreInputMode>('scored');
  const [selectedLeg, setSelectedLeg] = useState<number>(1);
  const [starterResolvedLocally, setStarterResolvedLocally] = useState<boolean>(false);

  // Forward-filling redo queue of undone inputs
  const [redoStack, setRedoStack] = useState<Array<{
    points: number;
    rawExpression?: string;
    mode: ScoreInputMode;
  }>>([]);
  const throwExpressionMapRef = useRef<Map<string, { rawExpression: string; mode: ScoreInputMode }>>(new Map());

  // Active session state (pure domain engine)
  const [session, setSession] = useState<MatchSessionState | null>(() => {
    if (!initialMatch || initialMatch.status === 'calling' || initialMatch.status === 'pending') {
      return null;
    }
    const effectiveGameMode = resolveMatchGameMode({
      match: initialMatch,
      tournament,
      throws: initialThrows,
    });
    const isModeCricket = isCricketMode(effectiveGameMode);

    const s = createInitialMatchSession({
      matchId: initialMatch.id,
      tournamentId: tournament.id,
      boardId: initialMatch.board_id ?? initialBoard.id,
      stationSessionId: initialMatch.station_session_id || localSessionId,
      activeStationName: initialMatch.active_station_name ?? null,
      stationVersion: initialMatch.station_version != null ? Number(initialMatch.station_version) : 0,
      leaseEpoch: initialMatch.station_lease_epoch != null ? Number(initialMatch.station_lease_epoch) : 1,
      player1Id: initialMatch.player1_id || initialPlayer1?.id || 'p1',
      player2Id: initialMatch.player2_id || initialPlayer2?.id || 'p2',
      gameMode: effectiveGameMode,
      legsToWin: initialMatch.legs_to_win,
      tournamentLegsToWin: tournament.legs_to_win,
      starterPlayerId:
        initialMatch.starter_player_id ??
        (tournament.who_starts_resolver ? null : initialMatch.player1_id || initialPlayer1?.id || 'p1'),
      maxTurnsPerLeg: initialMatch.max_turns_per_leg ?? tournament.max_turns_per_leg ?? null,
      teamFormat: (tournament.team_format as 'singles' | 'doubles') || 'singles',
      doublesRotationMode: (tournament.doubles_rotation_mode as 'leg_reset' | 'continuous') || 'leg_reset',
      initialStatus: initialMatch.status as MatchSessionState['status'],
      initialWinnerId: initialMatch.winner_id,
      initialCurrentLeg: initialMatch.current_leg,
      initialTurnPlayerId: initialMatch.current_turn_player_id,
      initialPlayer1Score: isModeCricket && (!initialThrows || initialThrows.length === 0) ? 0 : initialMatch.player1_score,
      initialPlayer2Score: isModeCricket && (!initialThrows || initialThrows.length === 0) ? 0 : initialMatch.player2_score,
      initialPlayer1LegsWon: initialMatch.player1_legs_won,
      initialPlayer2LegsWon: initialMatch.player2_legs_won,
      initialThrows,
      initialThrowerSlot: (initialMatch.current_thrower_slot as 1 | 2 | null) ?? 1,
    });

    // Check synchronous local storage cache
    const cached = loadMatchSessionSync(initialMatch.id);
    if (cached && cached.stationVersion >= s.stationVersion && cached.leaseEpoch >= s.leaseEpoch) {
      return cached;
    }
    return s;
  });

  const sessionRef = useRef<MatchSessionState | null>(session);
  sessionRef.current = session;

  // Synchronize state when initialMatch prop changes (e.g. from server revalidation)
  const currentMatchId = currentMatch?.id;
  useEffect(() => {
    if (initialMatch?.id !== currentMatchId) {
      setCurrentMatch(initialMatch);
      setPlayer1(initialPlayer1);
      setPlayer2(initialPlayer2);
      if (!initialMatch || initialMatch.status === 'calling' || initialMatch.status === 'pending') {
        setSession(null);
        setMatchWonData(null);
        setLegWonData(null);
      }
    }
  }, [initialMatch, currentMatchId, initialPlayer1, initialPlayer2]);

  // Sync selected leg with session.currentLeg
  useEffect(() => {
    if (session?.currentLeg) {
      setSelectedLeg(session.currentLeg);
    }
  }, [session?.currentLeg]);

  // Determine current station phase
  const phase: StationPhase = useMemo(() => {
    if (isPausedToIdle) return 'idle';
    if (!currentMatch) return 'idle';
    // Matches on deck / calling / pending must ALWAYS show the idle screen with the start button
    if (currentMatch.status === 'calling' || currentMatch.status === 'pending') {
      return 'idle';
    }
    if (currentMatch.status === 'completed' || session?.status === 'completed' || matchWonData) {
      return matchWonData ? 'completed' : 'idle';
    }
    if (currentMatch.status === 'in_progress' || session?.status === 'in_progress') {
      return 'scoring';
    }
    return 'idle';
  }, [isPausedToIdle, currentMatch, session?.status, matchWonData]);

  // Derived representation for UI
  const throws: ThrowRow[] = useMemo(() => {
    if (!session) return initialThrows;
    return session.throws.map(sessionThrowToRow);
  }, [session, initialThrows]);

  const activeMatchRow: MatchRow | null = useMemo(() => {
    if (session) {
      return sessionStateToMatchRow(session, board.id);
    }
    return currentMatch;
  }, [session, board.id, currentMatch]);

  // Active Thrower Determination
  const activePlayerId = session?.currentTurnPlayerId || session?.player1Id || player1?.id || '';
  const isP1Active = activePlayerId === (session?.player1Id || player1?.id);
  const activePlayer = isP1Active ? player1 : player2;
  const activeScore = isP1Active ? session?.player1Score ?? 501 : session?.player2Score ?? 501;

  // Starter Resolver (Bull-off) Overlay Visibility
  const showStarterResolver = useMemo(() => {
    if (isPausedToIdle || !currentMatch || !session) return false;
    if (session.status !== 'in_progress') return false;
    if (session.throws.length > 0) return false;
    if (starterResolvedLocally) return false;

    return Boolean(tournament.who_starts_resolver && !session.starterPlayerId);
  }, [isPausedToIdle, currentMatch, session, tournament.who_starts_resolver, starterResolvedLocally]);

  // Checkout hints
  const p1Score = session?.player1Score;
  const p1Checkout = useMemo(() => {
    if (p1Score == null) return null;
    return getCheckoutGuide(p1Score);
  }, [p1Score]);

  const p2Score = session?.player2Score;
  const p2Checkout = useMemo(() => {
    if (p2Score == null) return null;
    return getCheckoutGuide(p2Score);
  }, [p2Score]);

  // Live match statistics
  const matchStats = useMemo(() => {
    return calculateMatchLiveStats(
      player1?.id,
      player2?.id,
      throws,
      session?.currentLeg ?? 1
    );
  }, [player1?.id, player2?.id, throws, session?.currentLeg]);

  const isDoubles = session?.teamFormat === 'doubles' || tournament.team_format === 'doubles';
  const rotationMode: DoublesRotationMode =
    session?.doublesRotationMode ||
    (tournament.doubles_rotation_mode as DoublesRotationMode) ||
    'leg_reset';

  const doublesTurn = useMemo<DoublesTurnState | null>(() => {
    if (!isDoubles || !session) return null;
    const currentLegThrows = session.throws.filter((th) => th.legNumber === session.currentLeg);
    const throwsInLeg = currentLegThrows.length;
    const starterTeamId = session.starterPlayerId || session.player1Id || '';

    const p1 = {
      player1Name: player1?.team_player1_name || player1?.nickname || 'Player 1A',
      player2Name: player1?.team_player2_name || `${player1?.nickname || 'Player 1'} (Partner)`,
    };
    const p2 = {
      player1Name: player2?.team_player1_name || player2?.nickname || 'Player 2A',
      player2Name: player2?.team_player2_name || `${player2?.nickname || 'Player 2'} (Partner)`,
    };

    return getDoublesActiveTurn({
      team1Id: session.player1Id || '',
      team2Id: session.player2Id || '',
      starterTeamId,
      legNumber: session.currentLeg,
      throwsInCurrentLeg: throwsInLeg,
      cumulativeMatchThrows: session.throws.length,
      rotationMode,
      pair1: p1,
      pair2: p2,
    });
  }, [isDoubles, session, player1, player2, rotationMode]);

  const activeThrowerName = doublesTurn
    ? doublesTurn.activePlayerName
    : activePlayer?.nickname || 'Player';

  const setDartsAtDouble = useCallback(
    (dartsAtDouble: number, throwId?: string, dartsThrown?: number) => {
      if (!sessionRef.current) return;
      const res = reduceMatchSession(sessionRef.current, {
        type: 'SET_DARTS_AT_DOUBLE',
        throwId,
        dartsAtDouble,
        dartsThrown,
      });
      setSession(res.state);
      sessionRef.current = res.state;
    },
    []
  );

  // Expression evaluation and preview score calculation
  const parsedExpression = useMemo(() => {
    if (inputScore === '') return null;
    return evaluateScoreExpression(inputScore, activeScore, { mode: inputColumn });
  }, [inputScore, activeScore, inputColumn]);

  const previewCalculation = useMemo(() => {
    if (!parsedExpression) return null;
    return {
      isValid: parsedExpression.isValid,
      isBust: parsedExpression.isBust,
      isWinningCheckout: parsedExpression.isWinningCheckout,
      scoreAfter: parsedExpression.scoreAfter ?? activeScore,
      mode: parsedExpression.mode,
      pointsScored: parsedExpression.pointsScored,
      targetRemaining: parsedExpression.targetRemaining,
      reason: parsedExpression.errorMessage,
    };
  }, [parsedExpression, activeScore]);

  // Outbox background snapshot sync
  const lastSyncedVersionRef = useRef<number>(session?.stationVersion ?? 0);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSyncingRef = useRef(false);

  const flushSync = useCallback(async () => {
    const cur = sessionRef.current;
    if (!cur || isSyncingRef.current) return;
    if (cur.stationVersion <= lastSyncedVersionRef.current) return;

    isSyncingRef.current = true;
    setIsSyncing(true);

    const versionToSync = cur.stationVersion;
    // When match victory modal is awaiting user confirmation / undo, keep status as in_progress
    // and isCompleted as false so server does not prematurely settle bracket or free the board.
    const isPendingFinalizeConfirmation = Boolean(matchWonDataRef.current);
    const isCompleted = cur.status === 'completed' && !isPendingFinalizeConfirmation;
    const statusToSync =
      cur.status === 'completed' && isPendingFinalizeConfirmation
        ? 'in_progress'
        : cur.status;

    const payload: SyncSnapshotPayload = {
      matchId: cur.matchId,
      tournamentId: cur.tournamentId,
      stationSessionId: cur.stationSessionId,
      stationVersion: versionToSync,
      leaseEpoch: cur.leaseEpoch,
      status: statusToSync,
      winnerId: isPendingFinalizeConfirmation ? null : cur.winnerId,
      currentLeg: cur.currentLeg,
      currentTurnPlayerId: cur.currentTurnPlayerId,
      currentThrowerSlot: cur.currentThrowerSlot,
      player1Score: cur.player1Score,
      player2Score: cur.player2Score,
      player1LegsWon: cur.player1LegsWon,
      player2LegsWon: cur.player2LegsWon,
      starterPlayerId: cur.starterPlayerId,
      throws: cur.throws.map(sessionThrowToRow),
      isCompleted,
    };

    try {
      const res = await syncMatchSnapshotAction(payload);
      if (res.success) {
        setIsOffline(false);
        if (res.code === 'SYNCED') {
          lastSyncedVersionRef.current = versionToSync;
        } else if (res.code === 'OUTDATED_VERSION') {
          lastSyncedVersionRef.current = Math.max(versionToSync, res.currentServerVersion ?? versionToSync);
          void fetchMatchSnapshotClient(cur.matchId).then((snap) => {
            if (!snap.match) return;
            const serverThrows = (snap.throws || []).map(sessionThrowFromRow);
            const serverVer = snap.match.station_version != null ? Number(snap.match.station_version) : 0;
            setSession((prev) => {
              if (!prev) return null;
              const nextState = {
                ...prev,
                player1Score: snap.match!.player1_score,
                player2Score: snap.match!.player2_score,
                player1LegsWon: snap.match!.player1_legs_won,
                player2LegsWon: snap.match!.player2_legs_won,
                currentLeg: snap.match!.current_leg,
                currentTurnPlayerId: snap.match!.current_turn_player_id || prev.currentTurnPlayerId,
                currentThrowerSlot: (snap.match!.current_thrower_slot as 1 | 2 | null) ?? prev.currentThrowerSlot,
                starterPlayerId: snap.match!.starter_player_id || prev.starterPlayerId,
                stationVersion: Math.max(prev.stationVersion, serverVer),
                throws: serverThrows.length > 0 ? serverThrows : prev.throws,
              };
              sessionRef.current = nextState;
              return nextState;
            });
          });
        }
      } else if (res.code === 'LEASE_SUPERSEDED') {
        lastSyncedVersionRef.current = versionToSync;
        void fetchMatchSnapshotClient(cur.matchId).then((snap) => {
          if (!snap.match) return;
          const serverThrows = (snap.throws || []).map(sessionThrowFromRow);
          const serverVer = snap.match.station_version != null ? Number(snap.match.station_version) : 0;
          const serverEpoch = snap.match.station_lease_epoch != null ? Number(snap.match.station_lease_epoch) : 1;
          setSession((prev) => {
            if (!prev) return null;
            const nextState = {
              ...prev,
              leaseEpoch: serverEpoch,
              stationSessionId: snap.match!.station_session_id || prev.stationSessionId,
              activeStationName: snap.match!.active_station_name ?? null,
              player1Score: snap.match!.player1_score,
              player2Score: snap.match!.player2_score,
              player1LegsWon: snap.match!.player1_legs_won,
              player2LegsWon: snap.match!.player2_legs_won,
              currentLeg: snap.match!.current_leg,
              currentTurnPlayerId: snap.match!.current_turn_player_id || prev.currentTurnPlayerId,
              currentThrowerSlot: (snap.match!.current_thrower_slot as 1 | 2 | null) ?? prev.currentThrowerSlot,
              starterPlayerId: snap.match!.starter_player_id || prev.starterPlayerId,
              stationVersion: Math.max(prev.stationVersion, serverVer),
              throws: serverThrows.length > 0 ? serverThrows : prev.throws,
            };
            sessionRef.current = nextState;
            return nextState;
          });
        });
      }
    } catch {
      setIsOffline(true);
    } finally {
      isSyncingRef.current = false;
      setIsSyncing(false);

      // If more mutations occurred while in flight, flush again
      if (sessionRef.current && sessionRef.current.stationVersion > versionToSync) {
        void flushSync();
      }
    }
  }, []);

  // Save to IndexedDB and trigger instant LAN emit + debounced cloud sync on session changes
  useEffect(() => {
    if (!session) return;
    void saveMatchSession(session);

    if (session.stationVersion <= lastSyncedVersionRef.current) return;

    // 1. Instant 0ms LAN Dispatch directly to Organizer's laptop over local Wi-Fi
    if (lanClient.isConnected) {
      const isPending = Boolean(matchWonDataRef.current);
      const isCompleted = session.status === 'completed' && !isPending;
      const statusToSync =
        session.status === 'calling' || session.status === 'pending'
          ? 'in_progress'
          : session.status === 'completed' && isPending
          ? 'in_progress'
          : session.status;

      const lanPayload: SyncSnapshotPayload = {
        matchId: session.matchId,
        tournamentId: session.tournamentId,
        stationSessionId: session.stationSessionId,
        stationVersion: session.stationVersion,
        leaseEpoch: session.leaseEpoch,
        status: statusToSync,
        winnerId: isPending ? null : session.winnerId,
        currentLeg: session.currentLeg,
        currentTurnPlayerId: session.currentTurnPlayerId,
        currentThrowerSlot: session.currentThrowerSlot,
        player1Score: session.player1Score,
        player2Score: session.player2Score,
        player1LegsWon: session.player1LegsWon,
        player2LegsWon: session.player2LegsWon,
        starterPlayerId: session.starterPlayerId,
        throws: session.throws.map(sessionThrowToRow),
        isCompleted,
      };
      lanClient.sendSnapshot(lanPayload);
    }

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    const isCritical =
      session.status === 'completed' ||
      session.player1Score === 0 ||
      session.player2Score === 0;

    if (isCritical) {
      void flushSync();
    } else {
      debounceTimerRef.current = setTimeout(() => {
        void flushSync();
      }, 350);
    }

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [session, flushSync, lanClient]);

  // Background polling to keep station and tournament state authoritative
  useRealtimeFallbackPoll(
    async (isActive) => {
      // A match change while a request is in flight makes its response outdated
      const isStale = () => !isActive() || currentMatchRef.current !== currentMatch;
      try {
        const live = await fetchTournamentLiveDataClient(tournament.id);
        if (isStale()) return;
        if (live.matches) setTournamentMatches(live.matches);
        if (live.boards) setTournamentBoards(live.boards);
        if (live.players) setTournamentPlayers(live.players);

        const snap = await fetchBoardStationSnapshotClient(board.id);
        if (isStale() || !snap.board) return;
        setBoard(snap.board);

        if (snap.match) {
          const curSession = sessionRef.current;
          const snapEpoch = snap.match.station_lease_epoch != null ? Number(snap.match.station_lease_epoch) : 1;
          const epochBumped = Boolean(curSession && curSession.matchId === snap.match.id && snapEpoch > curSession.leaseEpoch);
          const matchChanged =
            snap.match.id !== currentMatch?.id ||
            snap.match.status !== currentMatch?.status ||
            epochBumped;

          if (matchChanged) {
            setCurrentMatch(snap.match);
            if (snap.player1) setPlayer1(snap.player1);
            if (snap.player2) setPlayer2(snap.player2);

            if (snap.match.status === 'calling' || snap.match.status === 'pending') {
              setSession(null);
              sessionRef.current = null;
              setMatchWonData(null);
              matchWonDataRef.current = null;
              setLegWonData(null);
              setDrawTiebreakerData(null);
              void deleteMatchSession(snap.match.id);
            } else if (
              snap.match.status === 'in_progress' &&
              (epochBumped || !sessionRef.current || sessionRef.current.matchId !== snap.match.id)
            ) {
              const throwsSnap = await fetchMatchSnapshotClient(snap.match.id);
              if (isStale()) return;
              const existingThrows = throwsSnap.throws || [];
              const effectiveGameMode = resolveMatchGameMode({
                match: snap.match,
                tournament,
                throws: existingThrows,
              });
              const isModeCricket = isCricketMode(effectiveGameMode);
              const newSession = createInitialMatchSession({
                matchId: snap.match.id,
                tournamentId: tournament.id,
                boardId: snap.board?.id ?? board.id,
                stationSessionId: snap.match.station_session_id || localSessionId,
                activeStationName: snap.match.active_station_name ?? null,
                stationVersion: snap.match.station_version != null ? Number(snap.match.station_version) : 0,
                leaseEpoch: snapEpoch,
                player1Id: snap.match.player1_id || snap.player1?.id || 'p1',
                player2Id: snap.match.player2_id || snap.player2?.id || 'p2',
                gameMode: effectiveGameMode,
                legsToWin: snap.match.legs_to_win,
                tournamentLegsToWin: tournament.legs_to_win,
                starterPlayerId:
                  snap.match.starter_player_id ??
                  (tournament.who_starts_resolver ? null : snap.match.player1_id || snap.player1?.id || 'p1'),
                maxTurnsPerLeg: snap.match.max_turns_per_leg ?? tournament.max_turns_per_leg ?? null,
                teamFormat: (tournament.team_format as 'singles' | 'doubles') || 'singles',
                doublesRotationMode: (tournament.doubles_rotation_mode as 'leg_reset' | 'continuous') || 'leg_reset',
                initialStatus: snap.match.status as MatchSessionState['status'],
                initialWinnerId: snap.match.winner_id,
                initialCurrentLeg: snap.match.current_leg,
                initialTurnPlayerId: snap.match.current_turn_player_id,
                initialPlayer1Score: isModeCricket && existingThrows.length === 0 ? 0 : snap.match.player1_score,
                initialPlayer2Score: isModeCricket && existingThrows.length === 0 ? 0 : snap.match.player2_score,
                initialPlayer1LegsWon: snap.match.player1_legs_won,
                initialPlayer2LegsWon: snap.match.player2_legs_won,
                initialThrows: existingThrows,
                initialThrowerSlot: (snap.match.current_thrower_slot as 1 | 2 | null) ?? 1,
              });
              setSession(newSession);
              sessionRef.current = newSession;
              lastSyncedVersionRef.current = newSession.stationVersion;
              if (existingThrows.length === 0) {
                setLegWonData(null);
                setMatchWonData(null);
                matchWonDataRef.current = null;
                setDrawTiebreakerData(null);
                setInputScore('');
                setStarterResolvedLocally(false);
                void deleteMatchSession(snap.match.id);
              }
            }
          }
        } else if (!snap.board.current_match_id && currentMatch) {
          setCurrentMatch(null);
          setSession(null);
          setMatchWonData(null);
          setLegWonData(null);
        }
      } catch {
        // Silently tolerate transient network blip
      }
    },
    isRealtimeConnected
  );

  // Standings, upcoming matches and the board list follow realtime rather than the fallback poll
  useEffect(() => {
    return subscribeToBoardsAndMatches(tournament.id, {
      onBoards: (event) =>
        setTournamentBoards((prev) => applyChange(prev, event, (a, b) => a.board_number - b.board_number)),
      onMatches: (event) =>
        setTournamentMatches((prev) =>
          applyMatchChange(prev, event, (a, b) => a.round - b.round || a.match_order - b.match_order)
        ),
    });
  }, [tournament.id]);

  // Single Realtime subscription with Echo Suppression
  useEffect(() => {
    const unsubscribe = subscribeToStation(board.id, currentMatch?.id ?? null, {
      onBoardUpdate: (updatedBoard) => {
        setBoard(updatedBoard);
        void fetchBoardStationSnapshotClient(updatedBoard.id).then(async (snap) => {
          if (!snap.board) return;
          setBoard(snap.board);
          if (snap.match) {
            setCurrentMatch(snap.match);
            if (snap.player1) setPlayer1(snap.player1);
            if (snap.player2) setPlayer2(snap.player2);
            if (snap.match.status === 'calling' || snap.match.status === 'pending') {
              setSession(null);
              setMatchWonData(null);
              setLegWonData(null);
            } else if (
              snap.match.status === 'in_progress' &&
              (!sessionRef.current || sessionRef.current.matchId !== snap.match.id)
            ) {
              const throwsSnap = await fetchMatchSnapshotClient(snap.match.id);
              const existingThrows = throwsSnap.throws || [];
              const effectiveGameMode = resolveMatchGameMode({
                match: snap.match,
                tournament,
                throws: existingThrows,
              });
              const isModeCricket = isCricketMode(effectiveGameMode);
              const newSession = createInitialMatchSession({
                matchId: snap.match.id,
                tournamentId: tournament.id,
                boardId: snap.board?.id ?? updatedBoard.id,
                stationSessionId: snap.match.station_session_id || localSessionId,
                activeStationName: snap.match.active_station_name ?? null,
                stationVersion: snap.match.station_version != null ? Number(snap.match.station_version) : 0,
                leaseEpoch: snap.match.station_lease_epoch != null ? Number(snap.match.station_lease_epoch) : 1,
                player1Id: snap.match.player1_id || snap.player1?.id || 'p1',
                player2Id: snap.match.player2_id || snap.player2?.id || 'p2',
                gameMode: effectiveGameMode,
                legsToWin: snap.match.legs_to_win,
                tournamentLegsToWin: tournament.legs_to_win,
                starterPlayerId:
                  snap.match.starter_player_id ??
                  (tournament.who_starts_resolver ? null : snap.match.player1_id || snap.player1?.id || 'p1'),
                maxTurnsPerLeg: snap.match.max_turns_per_leg ?? tournament.max_turns_per_leg ?? null,
                teamFormat: (tournament.team_format as 'singles' | 'doubles') || 'singles',
                doublesRotationMode: (tournament.doubles_rotation_mode as 'leg_reset' | 'continuous') || 'leg_reset',
                initialStatus: snap.match.status as MatchSessionState['status'],
                initialWinnerId: snap.match.winner_id,
                initialCurrentLeg: snap.match.current_leg,
                initialTurnPlayerId: snap.match.current_turn_player_id,
                initialPlayer1Score: isModeCricket && existingThrows.length === 0 ? 0 : snap.match.player1_score,
                initialPlayer2Score: isModeCricket && existingThrows.length === 0 ? 0 : snap.match.player2_score,
                initialPlayer1LegsWon: snap.match.player1_legs_won,
                initialPlayer2LegsWon: snap.match.player2_legs_won,
                initialThrows: existingThrows,
                initialThrowerSlot: (snap.match.current_thrower_slot as 1 | 2 | null) ?? 1,
              });
              setSession(newSession);
              sessionRef.current = newSession;
            }
          } else {
            setCurrentMatch(null);
            setSession(null);
            setMatchWonData(null);
            setLegWonData(null);
          }
        });
      },
      onMatchUpdate: (updatedMatch) => {
        const serverVer = updatedMatch.station_version != null ? Number(updatedMatch.station_version) : 0;
        const serverEpoch = updatedMatch.station_lease_epoch != null ? Number(updatedMatch.station_lease_epoch) : 1;

        // Echo suppression: Ignore broadcasts originated by this station at same/older epoch & version and same status
        if (
          updatedMatch.station_session_id === localSessionId &&
          sessionRef.current &&
          serverEpoch <= sessionRef.current.leaseEpoch &&
          serverVer <= sessionRef.current.stationVersion &&
          updatedMatch.status === sessionRef.current.status
        ) {
          return;
        }

        // External updates (e.g. organizer reset, completion, calling, pending, or in_progress)
        if (
          updatedMatch.status === 'completed' ||
          updatedMatch.status === 'walkover' ||
          updatedMatch.status === 'pending' ||
          updatedMatch.status === 'calling'
        ) {
          if (updatedMatch.status === 'pending' || updatedMatch.status === 'calling') {
            void deleteMatchSession(updatedMatch.id);
            setSession(null);
            sessionRef.current = null;
            setMatchWonData(null);
            matchWonDataRef.current = null;
            setLegWonData(null);
            setDrawTiebreakerData(null);
            setInputScore('');
            setStarterResolvedLocally(false);
            lastSyncedVersionRef.current = 0;
            setCurrentMatch(updatedMatch.status === 'pending' && !updatedMatch.board_id ? null : updatedMatch);
          } else {
            setCurrentMatch(updatedMatch);
            if (sessionRef.current) {
              setSession((prev) =>
                prev
                  ? {
                      ...prev,
                      status: updatedMatch.status as MatchSessionState['status'],
                      stationVersion: Math.max(prev.stationVersion, serverVer),
                      leaseEpoch: Math.max(prev.leaseEpoch, serverEpoch),
                    }
                  : null
              );
            }
          }
        } else if (updatedMatch.status === 'in_progress') {
          setCurrentMatch(updatedMatch);
          if (!sessionRef.current || sessionRef.current.matchId !== updatedMatch.id) {
            void fetchMatchSnapshotClient(updatedMatch.id).then((throwsSnap) => {
              const existingThrows = throwsSnap.throws || [];
              const effectiveGameMode = resolveMatchGameMode({
                match: updatedMatch,
                tournament,
                throws: existingThrows,
              });
              const isModeCricket = isCricketMode(effectiveGameMode);
              const newSession = createInitialMatchSession({
                matchId: updatedMatch.id,
                tournamentId: tournament.id,
                boardId: updatedMatch.board_id ?? board.id,
                stationSessionId: updatedMatch.station_session_id || localSessionId,
                activeStationName: updatedMatch.active_station_name ?? null,
                stationVersion: updatedMatch.station_version != null ? Number(updatedMatch.station_version) : 0,
                leaseEpoch: updatedMatch.station_lease_epoch != null ? Number(updatedMatch.station_lease_epoch) : 1,
                player1Id: updatedMatch.player1_id || player1?.id || 'p1',
                player2Id: updatedMatch.player2_id || player2?.id || 'p2',
                gameMode: effectiveGameMode,
                legsToWin: updatedMatch.legs_to_win,
                tournamentLegsToWin: tournament.legs_to_win,
                starterPlayerId:
                  updatedMatch.starter_player_id ??
                  (tournament.who_starts_resolver ? null : updatedMatch.player1_id || player1?.id || 'p1'),
                maxTurnsPerLeg: updatedMatch.max_turns_per_leg ?? tournament.max_turns_per_leg ?? null,
                teamFormat: (tournament.team_format as 'singles' | 'doubles') || 'singles',
                doublesRotationMode: (tournament.doubles_rotation_mode as 'leg_reset' | 'continuous') || 'leg_reset',
                initialStatus: updatedMatch.status as MatchSessionState['status'],
                initialWinnerId: updatedMatch.winner_id,
                initialCurrentLeg: updatedMatch.current_leg,
                initialTurnPlayerId: updatedMatch.current_turn_player_id,
                initialPlayer1Score: isModeCricket && existingThrows.length === 0 ? 0 : updatedMatch.player1_score,
                initialPlayer2Score: isModeCricket && existingThrows.length === 0 ? 0 : updatedMatch.player2_score,
                initialPlayer1LegsWon: updatedMatch.player1_legs_won,
                initialPlayer2LegsWon: updatedMatch.player2_legs_won,
                initialThrows: existingThrows,
                initialThrowerSlot: (updatedMatch.current_thrower_slot as 1 | 2 | null) ?? 1,
              });
              setSession(newSession);
              sessionRef.current = newSession;
            });
          } else {
            const serverVer = updatedMatch.station_version != null ? Number(updatedMatch.station_version) : 0;
            const serverEpoch = updatedMatch.station_lease_epoch != null ? Number(updatedMatch.station_lease_epoch) : 1;
            const cur = sessionRef.current;

            // In-flight write & monotonic protection:
            // If local station is ahead of the broadcast and no higher epoch lease takeover, ignore lagging packet
            if (cur && serverEpoch <= cur.leaseEpoch && serverVer <= cur.stationVersion) {
              return;
            }

            void fetchMatchSnapshotClient(updatedMatch.id).then((snap) => {
              const serverThrows = (snap.throws || []).map(sessionThrowFromRow);
              const isEpochReset = serverEpoch > (sessionRef.current?.leaseEpoch ?? 1);
              setSession((prev) => {
                if (!prev) return null;
                const nextState: MatchSessionState = {
                  ...prev,
                  status: updatedMatch.status as MatchSessionState['status'],
                  winnerId: updatedMatch.winner_id ?? null,
                  player1Score: updatedMatch.player1_score,
                  player2Score: updatedMatch.player2_score,
                  player1LegsWon: updatedMatch.player1_legs_won,
                  player2LegsWon: updatedMatch.player2_legs_won,
                  currentLeg: updatedMatch.current_leg,
                  currentTurnPlayerId: updatedMatch.current_turn_player_id || prev.currentTurnPlayerId,
                  currentThrowerSlot: (updatedMatch.current_thrower_slot as 1 | 2 | null) ?? prev.currentThrowerSlot,
                  starterPlayerId: updatedMatch.starter_player_id ?? null,
                  stationVersion: isEpochReset ? serverVer : Math.max(prev.stationVersion, serverVer),
                  leaseEpoch: Math.max(prev.leaseEpoch, serverEpoch),
                  throws: isEpochReset ? serverThrows : (serverThrows.length > 0 ? serverThrows : prev.throws),
                };
                sessionRef.current = nextState;
                return nextState;
              });
              if (isEpochReset) {
                lastSyncedVersionRef.current = serverVer;
                if (serverThrows.length === 0) {
                  void deleteMatchSession(updatedMatch.id);
                  setLegWonData(null);
                  setMatchWonData(null);
                  matchWonDataRef.current = null;
                  setDrawTiebreakerData(null);
                  setInputScore('');
                  setStarterResolvedLocally(false);
                }
              } else {
                lastSyncedVersionRef.current = Math.max(lastSyncedVersionRef.current, serverVer);
              }
            });
          }
        }
      },
      onConnectionChange: (connected) => {
        setIsOffline(!connected);
        setIsRealtimeConnected(connected);
      },
    });
    return () => {
      unsubscribe();
      setIsRealtimeConnected(false);
    };
  }, [board.id, currentMatch?.id, localSessionId, player1?.id, player2?.id, tournament]);

  // Synchronous Input & Scoring Actions
  const appendDigit = useCallback(
    (digit: string) => {
      triggerHaptic(10);
      setInputScore((prev) => {
        if (digit === '=' && prev === '') {
          setInputColumn('toGo');
        }
        return appendScoreInput(prev, digit, { mode: inputColumn });
      });
    },
    [inputColumn]
  );

  const isUndoingRef = useRef(false);

  const undoLastThrow = useCallback(
    (restoreToInput = false) => {
      if (isUndoingRef.current) return;
      const cur = sessionRef.current;
      if (!cur || cur.throws.length === 0) return;

      const throwToUndo = cur.throws[0];
      const meta = throwToUndo ? throwExpressionMapRef.current.get(throwToUndo.id) : undefined;

      isUndoingRef.current = true;
      try {
        triggerHaptic(20);
        const res = reduceMatchSession(cur, { type: 'UNDO_LAST_THROW' });
        if (!res.error) {
          matchWonDataRef.current = null;
          setMatchWonData(null);
          setSession(res.state);
          sessionRef.current = res.state;
          setLegWonData(null);
          setDrawTiebreakerData(null);

          // Push onto forward-filling redoStack
          if (throwToUndo) {
            setRedoStack((prev) => [
              {
                points: throwToUndo.pointsScored,
                rawExpression: meta?.rawExpression || String(throwToUndo.pointsScored),
                mode: meta?.mode || 'scored',
              },
              ...prev,
            ]);
          }

          // If undone throw had points and restoration requested, restore to input for quick correction
          if (restoreToInput && res.event?.kind === 'undone' && res.event.restoredPoints !== null) {
            setInputScore(meta?.rawExpression || String(res.event.restoredPoints));
            setInputColumn(meta?.mode || 'scored');
          } else {
            setInputScore('');
            setInputColumn('scored');
          }
          void flushSync();
        }
      } finally {
        isUndoingRef.current = false;
      }
    },
    [flushSync]
  );

  const handleRedo = useCallback(() => {
    if (isUndoingRef.current) return;
    if (redoStack.length === 0) return;

    const cur = sessionRef.current;
    if (!cur) return;

    triggerHaptic(15);
    const [nextRedo, ...remaining] = redoStack;
    setRedoStack(remaining);

    const res = reduceMatchSession(cur, {
      type: 'RECORD_THROW',
      points: nextRedo.points,
    });

    if (res.error) {
      triggerHaptic(50);
      return;
    }

    if (res.state.throws[0]) {
      throwExpressionMapRef.current.set(res.state.throws[0].id, {
        rawExpression: nextRedo.rawExpression || String(nextRedo.points),
        mode: nextRedo.mode || 'scored',
      });
    }

    setSession(res.state);
    sessionRef.current = res.state;

    // If there is another undone throw forward in the queue, forward-fill the newly focused input
    if (remaining.length > 0) {
      const nextForward = remaining[0];
      setInputColumn(nextForward.mode || 'scored');
      setInputScore(nextForward.rawExpression || String(nextForward.points));
    } else {
      setInputScore('');
      setInputColumn('scored');
    }

    if (res.event) {
      if (res.event.kind === 'bust') {
        setBustAlert({
          restoredScore: res.event.restoredScore,
          playerNickname:
            res.event.playerId === (player1?.id ?? cur.player1Id)
              ? player1?.nickname || 'Player 1'
              : player2?.nickname || 'Player 2',
        });
      } else if (res.event.kind === 'leg_won') {
        const winName =
          res.event.winnerId === (player1?.id ?? cur.player1Id)
            ? player1?.nickname || 'Player 1'
            : player2?.nickname || 'Player 2';
        setLegWonData({
          winnerName: winName,
          legNumber: res.event.legNumber,
          checkoutScore: res.event.checkoutScore,
          p1Legs: res.state.player1LegsWon,
          p2Legs: res.state.player2LegsWon,
        });
      } else if (res.event.kind === 'leg_draw') {
        triggerHaptic(40);
        setDrawTiebreakerData({
          tiedScore: res.event.tiedScore,
          roundNumber: res.event.roundNumber,
        });
      } else if (res.event.kind === 'match_won') {
        const winName =
          res.event.winnerId === (player1?.id ?? cur.player1Id)
            ? player1?.nickname || 'Player 1'
            : player2?.nickname || 'Player 2';
        const wonData = {
          winnerId: res.event.winnerId,
          winnerName: winName,
          p1Legs: res.event.p1Legs,
          p2Legs: res.event.p2Legs,
          checkoutScore: res.event.checkoutScore ?? nextRedo.points,
          legNumber: res.event.legNumber ?? cur.currentLeg,
        };
        matchWonDataRef.current = wonData;
        setMatchWonData(wonData);
      }
    }

    void flushSync();
  }, [flushSync, player1, player2, redoStack]);

  const deleteDigit = useCallback(() => {
    triggerHaptic(10);
    if (inputScore.length > 0) {
      setInputScore((prev) => prev.slice(0, -1));
      return;
    }
    // When input buffer is empty, backspace undoes the last throw and restores score
    undoLastThrow(true);
  }, [inputScore, undoLastThrow]);

  const clearInput = useCallback(() => {
    triggerHaptic(15);
    setInputScore('');
    setInputColumn('scored');
  }, []);

  const handleQuickScore = useCallback((score: number) => {
    triggerHaptic(12);
    setInputColumn('scored');
    setInputScore(score.toString());
  }, []);

  const manualBust = useCallback(() => {
    const cur = sessionRef.current;
    if (!cur) return;
    const activeScoreBefore = activeScore;
    const activePlayerName = isP1Active
      ? player1?.nickname || 'Player 1'
      : player2?.nickname || 'Player 2';
    triggerHaptic(30);
    setInputScore('');
    setInputColumn('scored');

    const res = reduceMatchSession(cur, {
      type: 'RECORD_THROW',
      points: 0,
      isManualBust: true,
    });

    if (res.error) {
      triggerHaptic(50);
      return;
    }

    setSession(res.state);
    sessionRef.current = res.state;
    setBustAlert({
      restoredScore: activeScore,
      playerNickname: activePlayerName,
    });
    setTimeout(() => setBustAlert(null), 2500);

    if (askDartsAtDouble && activeScoreBefore <= 50 && res.state.status === 'in_progress' && res.state.throws[0]) {
      setDoublePromptData({
        throwId: res.state.throws[0].id,
        scoreBefore: activeScoreBefore,
        playerNickname: activePlayerName,
      });
    }
    void flushSync();
  }, [activeScore, askDartsAtDouble, flushSync, isP1Active, player1, player2]);

  const submitScore = useCallback(
    (customScore?: number) => {
      const cur = sessionRef.current;
      if (!cur) return;

      let raw: number;
      if (customScore !== undefined) {
        raw = customScore;
      } else {
        if (!parsedExpression || !parsedExpression.isValid || parsedExpression.pointsScored === null) {
          triggerHaptic(50);
          return;
        }
        raw = parsedExpression.pointsScored;
      }

      if (raw < 0 || raw > 180) {
        triggerHaptic(50);
        return;
      }

      const activeScoreBefore = activeScore;
      const activePlayerName = isP1Active
        ? player1?.nickname || 'Player 1'
        : player2?.nickname || 'Player 2';

      const res = reduceMatchSession(cur, {
        type: 'RECORD_THROW',
        points: raw,
      });

      if (res.error) {
        triggerHaptic(50);
        return;
      }

      triggerHaptic(20);
      setSession(res.state);
      sessionRef.current = res.state;
      if (res.state.throws[0]) {
        throwExpressionMapRef.current.set(res.state.throws[0].id, {
          rawExpression: inputScore || String(raw),
          mode: inputColumn,
        });
      }
      setRedoStack([]); // Submitting a new score creates a new timeline branch, resetting forward redo queue
      setInputScore('');
      setInputColumn('scored');

      if (res.event) {
        if (res.event.kind === 'bust') {
          setBustAlert({
            restoredScore: res.event.restoredScore,
            playerNickname:
              res.event.playerId === (player1?.id ?? cur.player1Id)
                ? player1?.nickname || 'Player 1'
                : player2?.nickname || 'Player 2',
          });
        } else if (res.event.kind === 'leg_won') {
          const winName =
            res.event.winnerId === (player1?.id ?? cur.player1Id)
              ? player1?.nickname || 'Player 1'
              : player2?.nickname || 'Player 2';
          setLegWonData({
            winnerName: winName,
            legNumber: res.event.legNumber,
            checkoutScore: res.event.checkoutScore,
            p1Legs: res.state.player1LegsWon,
            p2Legs: res.state.player2LegsWon,
          });
        } else if (res.event.kind === 'leg_draw') {
          triggerHaptic(40);
          setDrawTiebreakerData({
            tiedScore: res.event.tiedScore,
            roundNumber: res.event.roundNumber,
          });
        } else if (res.event.kind === 'match_won') {
          const winName =
            res.event.winnerId === (player1?.id ?? cur.player1Id)
              ? player1?.nickname || 'Player 1'
              : player2?.nickname || 'Player 2';
          const wonData = {
            winnerName: winName,
            winnerId: res.event.winnerId,
            p1Legs: res.event.p1Legs,
            p2Legs: res.event.p2Legs,
            checkoutScore: res.event.checkoutScore ?? raw,
            legNumber: res.event.legNumber ?? cur.currentLeg,
          };
          matchWonDataRef.current = wonData;
          setMatchWonData(wonData);
        }
      }

      if (
        askDartsAtDouble &&
        activeScoreBefore <= 50 &&
        res.state.status === 'in_progress' &&
        res.event?.kind !== 'leg_won' &&
        res.event?.kind !== 'match_won' &&
        res.state.throws[0]
      ) {
        setDoublePromptData({
          throwId: res.state.throws[0].id,
          scoreBefore: activeScoreBefore,
          playerNickname: activePlayerName,
        });
      }
    },
    [activeScore, askDartsAtDouble, inputColumn, inputScore, isP1Active, parsedExpression, player1, player2]
  );

  const editThrow = useCallback(async (throwId: string, newPoints: number): Promise<boolean> => {
    const cur = sessionRef.current;
    if (!cur) return false;

    const res = reduceMatchSession(cur, {
      type: 'EDIT_THROW',
      throwId,
      newPoints,
    });

    if (res.error) {
      triggerHaptic(50);
      return false;
    }

    triggerHaptic(20);
    setRedoStack([]); // Committing an out-of-order past throw edit resets the redo queue (Option 1)
    setSession(res.state);
    sessionRef.current = res.state;
    void flushSync();
    return true;
  }, [flushSync]);

  const setStarter = useCallback(
    (starter: string | number) => {
      const cur = sessionRef.current;
      if (!cur) return;
      let targetId = cur.player1Id;
      if (
        starter === 2 ||
        starter === '2' ||
        starter === cur.player2Id ||
        (player2 && starter === player2.id)
      ) {
        targetId = cur.player2Id;
      } else if (
        starter === 1 ||
        starter === '1' ||
        starter === cur.player1Id ||
        (player1 && starter === player1.id)
      ) {
        targetId = cur.player1Id;
      }
      triggerHaptic(15);
      const res = reduceMatchSession(cur, {
        type: 'SET_STARTER',
        starterPlayerId: targetId,
      });
      if (!res.error) {
        setStarterResolvedLocally(true);
        setSession(res.state);
        sessionRef.current = res.state;
        void flushSync();
      }
    },
    [player1, player2, flushSync]
  );

  const swapScores = useCallback(() => {
    const cur = sessionRef.current;
    if (!cur) return;
    triggerHaptic(25);
    const res = reduceMatchSession(cur, { type: 'SWAP_SCORES' });
    if (!res.error) {
      setSession(res.state);
      sessionRef.current = res.state;
      setShowSwapScoresDialog(false);
      void flushSync();
    }
  }, [flushSync]);

  const resolveDraw = useCallback(
    (winnerPlayerId: string) => {
      const cur = sessionRef.current;
      if (!cur) return;
      triggerHaptic(30);
      const res = reduceMatchSession(cur, {
        type: 'RESOLVE_DRAW',
        winnerPlayerId,
      });
      if (!res.error) {
        setSession(res.state);
        sessionRef.current = res.state;
        setDrawTiebreakerData(null);
        if (res.event?.kind === 'match_won') {
          const winName =
            res.event.winnerId === (player1?.id ?? cur.player1Id)
              ? player1?.nickname || 'Player 1'
              : player2?.nickname || 'Player 2';
          const wonData = {
            winnerName: winName,
            winnerId: res.event.winnerId,
            p1Legs: res.event.p1Legs,
            p2Legs: res.event.p2Legs,
            checkoutScore: 0,
            legNumber: cur.currentLeg,
          };
          matchWonDataRef.current = wonData;
          setMatchWonData(wonData);
        }
        void flushSync();
      }
    },
    [flushSync, player1, player2]
  );

  const startMatch = useCallback(
    async (matchId?: string) => {
      const targetId = matchId || currentMatch?.id;
      if (!targetId) return;

      setIsStartingMatch(true);
      setIsPausedToIdle(false);
      setStarterResolvedLocally(false);
      try {
        const res = await startMatchAction(targetId);
        if (res.success) {
          const matchToStart =
            currentMatch?.id === targetId
              ? currentMatch
              : tournamentMatches.find((m) => m.id === targetId) ?? null;
          const updatedMatch: MatchRow | null = matchToStart
            ? { ...matchToStart, status: 'in_progress' }
            : null;
          if (updatedMatch) setCurrentMatch(updatedMatch);

          const effectiveGameMode = resolveMatchGameMode({
            match: updatedMatch,
            tournament,
            throws: sessionRef.current?.matchId === targetId ? sessionRef.current.throws : initialThrows,
          });
          const startScore = getStartingScore(effectiveGameMode);

          const existingSession =
            sessionRef.current?.matchId === targetId
              ? sessionRef.current
              : loadMatchSessionSync(targetId);

          const existingThrows =
            existingSession && existingSession.throws.length > 0
              ? existingSession.throws
              : initialMatch?.id === targetId
              ? initialThrows
              : [];

          const isResuming = Boolean(
            matchToStart &&
              (matchToStart.status === 'in_progress' ||
                (matchToStart.current_leg ?? 1) > 1 ||
                existingThrows.length > 0)
          );

          const newSession = createInitialMatchSession({
            matchId: targetId,
            tournamentId: tournament.id,
            boardId: board.id,
            stationSessionId: localSessionId,
            activeStationName: getStationDeviceName(),
            stationVersion: Math.max(1, (existingSession?.stationVersion ?? 0) + 1),
            leaseEpoch: Math.max(1, existingSession?.leaseEpoch ?? 1),
            player1Id: updatedMatch?.player1_id || player1?.id || 'p1',
            player2Id: updatedMatch?.player2_id || player2?.id || 'p2',
            gameMode: effectiveGameMode,
            legsToWin: updatedMatch?.legs_to_win ?? tournament.legs_to_win ?? 3,
            tournamentLegsToWin: tournament.legs_to_win,
            starterPlayerId: updatedMatch?.starter_player_id ?? existingSession?.starterPlayerId ?? null,
            maxTurnsPerLeg: updatedMatch?.max_turns_per_leg ?? tournament.max_turns_per_leg ?? null,
            teamFormat: (tournament.team_format as 'singles' | 'doubles') || 'singles',
            doublesRotationMode:
              (tournament.doubles_rotation_mode as 'leg_reset' | 'continuous') || 'leg_reset',
            initialStatus: 'in_progress',
            initialWinnerId: null,
            initialCurrentLeg: isResuming ? (existingSession?.currentLeg ?? updatedMatch?.current_leg ?? 1) : 1,
            initialTurnPlayerId:
              updatedMatch?.current_turn_player_id ??
              existingSession?.currentTurnPlayerId ??
              updatedMatch?.player1_id ??
              player1?.id,
            initialPlayer1Score: isResuming
              ? (existingSession?.player1Score ?? updatedMatch?.player1_score ?? startScore)
              : startScore,
            initialPlayer2Score: isResuming
              ? (existingSession?.player2Score ?? updatedMatch?.player2_score ?? startScore)
              : startScore,
            initialPlayer1LegsWon: isResuming
              ? (existingSession?.player1LegsWon ?? updatedMatch?.player1_legs_won ?? 0)
              : 0,
            initialPlayer2LegsWon: isResuming
              ? (existingSession?.player2LegsWon ?? updatedMatch?.player2_legs_won ?? 0)
              : 0,
            initialThrows: isResuming ? existingThrows : [],
            initialThrowerSlot: isResuming
              ? (existingSession?.currentThrowerSlot ??
                  (updatedMatch?.current_thrower_slot as 1 | 2 | null) ??
                  1)
              : 1,
          });
          setSession(newSession);
          sessionRef.current = newSession;
          if (
            newSession.legsToWin > 0 &&
            (newSession.player1LegsWon >= newSession.legsToWin ||
              newSession.player2LegsWon >= newSession.legsToWin)
          ) {
            const winnerId =
              newSession.player1LegsWon >= newSession.legsToWin
                ? newSession.player1Id
                : newSession.player2Id;
            const winPlayer =
              tournamentPlayers.find((p) => p.id === winnerId) ??
              (winnerId === player1?.id ? player1 : player2);
            const wonData = {
              winnerName: winPlayer?.nickname || (winnerId === newSession.player1Id ? 'Player 1' : 'Player 2'),
              winnerId,
              p1Legs: newSession.player1LegsWon,
              p2Legs: newSession.player2LegsWon,
              checkoutScore: 0,
              legNumber: newSession.currentLeg,
            };
            matchWonDataRef.current = wonData;
            setMatchWonData(wonData);
          }
        }
      } finally {
        setIsStartingMatch(false);
      }
    },
    [currentMatch, tournamentMatches, tournamentPlayers, tournament, board.id, localSessionId, player1, player2, initialMatch, initialThrows]
  );

  const resetMatch = useCallback(async () => {
    if (!currentMatch?.id) return;
    const res = await resetMatchScorerAction(currentMatch.id);
    if (res.success) {
      setShowResetDialog(false);
      setStarterResolvedLocally(false);
      const effectiveMode = resolveMatchGameMode({
        match: currentMatch,
        tournament,
      });
      const startingScore = getStartingScore(effectiveMode);
      const starterId = tournament.who_starts_resolver
        ? null
        : (currentMatch.starter_player_id ?? currentMatch.player1_id ?? player1?.id ?? 'p1');
      const nextEpoch = res.stationLeaseEpoch ?? ((sessionRef.current?.leaseEpoch ?? 1) + 1);
      lastSyncedVersionRef.current = 0;
      void deleteMatchSession(currentMatch.id);

      setSession((prev) => {
        if (!prev) return null;
        const resetState: MatchSessionState = {
          ...prev,
          status: 'in_progress',
          winnerId: null,
          player1LegsWon: 0,
          player2LegsWon: 0,
          player1Score: startingScore,
          player2Score: startingScore,
          currentLeg: 1,
          currentTurnPlayerId: starterId ?? prev.player1Id,
          currentThrowerSlot: 1,
          starterPlayerId: starterId,
          throws: [],
          stationVersion: 0,
          leaseEpoch: nextEpoch,
        };
        sessionRef.current = resetState;
        return resetState;
      });

      setCurrentMatch((prev) =>
        prev
          ? {
              ...prev,
              status: 'in_progress',
              winner_id: null,
              player1_legs_won: 0,
              player2_legs_won: 0,
              player1_score: startingScore,
              player2_score: startingScore,
              current_leg: 1,
              current_turn_player_id: starterId ?? prev.player1_id ?? 'p1',
              starter_player_id: starterId,
              station_lease_epoch: nextEpoch,
              station_version: 0,
            }
          : null
      );
      setLegWonData(null);
      setMatchWonData(null);
      matchWonDataRef.current = null;
      setDrawTiebreakerData(null);
      setInputScore('');
    }
  }, [
    currentMatch,
    tournament,
    player1?.id,
  ]);

  const finalizeMatch = useCallback(async () => {
    if (isFinalizingMatchRef.current) return;
    const cur = sessionRef.current;
    const winnerId = cur?.winnerId || matchWonDataRef.current?.winnerId;
    if (!currentMatch?.id || !winnerId) return;

    const p1Legs = matchWonDataRef.current?.p1Legs ?? cur?.player1LegsWon;
    const p2Legs = matchWonDataRef.current?.p2Legs ?? cur?.player2LegsWon;

    isFinalizingMatchRef.current = true;
    setIsFinalizingMatch(true);
    try {
      await flushSync();
      const res = await finalizeMatchScorerAction(currentMatch.id, winnerId, {
        player1LegsWon: p1Legs,
        player2LegsWon: p2Legs,
      });
      if (res.success) {
        const finalizedId = currentMatch.id;
        void deleteMatchSession(finalizedId);
        setTournamentMatches((prev) =>
          prev.map((m) =>
            m.id === finalizedId
              ? {
                  ...m,
                  status: 'completed',
                  board_id: null,
                  winner_id: winnerId,
                  player1_legs_won: p1Legs ?? m.player1_legs_won,
                  player2_legs_won: p2Legs ?? m.player2_legs_won,
                }
              : m
          )
        );
        setBoard((prev) =>
          prev.current_match_id === finalizedId
            ? { ...prev, current_match_id: null, status: 'idle' }
            : prev
        );
        matchWonDataRef.current = null;
        setMatchWonData(null);
        setLegWonData(null);
        setSession(null);
        sessionRef.current = null;
        setCurrentMatch(null);
      }
    } finally {
      isFinalizingMatchRef.current = false;
      setIsFinalizingMatch(false);
    }
  }, [currentMatch?.id, flushSync]);

  const returnToIdle = useCallback(() => {
    setIsPausedToIdle(true);
  }, []);

  const reopenMatch = useCallback(async () => {
    if (!currentMatch?.id) return;
    const res = await reopenMatchScorerAction(currentMatch.id);
    if (res.success) {
      setCurrentMatch((prev) => (prev ? { ...prev, status: 'in_progress' } : null));
      setMatchWonData(null);
      if (sessionRef.current) {
        setSession((prev) => (prev ? { ...prev, status: 'in_progress', winnerId: null } : null));
      }
    }
  }, [currentMatch?.id]);

  const isCricket = useMemo(() => {
    if (session?.gameMode) {
      return isCricketMode(session.gameMode);
    }
    return isCricketMode(
      resolveMatchGameMode({
        match: activeMatchRow,
        tournament,
        throws: session?.throws || initialThrows,
      })
    );
  }, [session?.gameMode, activeMatchRow, tournament, session?.throws, initialThrows]);

  const cricketLegState = useMemo(() => {
    if (!isCricket || !session) return null;
    const currentLegThrows = session.throws.filter(
      (th) => th.legNumber === session.currentLeg
    );
    const chronological = [...currentLegThrows].reverse();
    const variant = resolveCricketVariant(session.gameMode);
    return reconstructCricketLegState(
      chronological,
      session.player1Id,
      variant
    );
  }, [isCricket, session]);

  const cricketP1Mpr = useMemo(() => {
    if (!isCricket || !session) return 0;
    return calculatePlayerMPR(session.throws, session.player1Id);
  }, [isCricket, session]);

  const cricketP2Mpr = useMemo(() => {
    if (!isCricket || !session) return 0;
    return calculatePlayerMPR(session.throws, session.player2Id);
  }, [isCricket, session]);

  const submitCricketTurn = useCallback(
    (darts: CricketDart[]) => {
      const cur = sessionRef.current;
      if (!cur || darts.length === 0) return;

      const variant = resolveCricketVariant(cur.gameMode);
      const res = reduceMatchSession(cur, {
        type: 'RECORD_CRICKET_TURN',
        darts,
        variant,
      });

      if (res.error) {
        triggerHaptic(50);
        return;
      }

      triggerHaptic(20);
      setSession(res.state);
      sessionRef.current = res.state;
      setRedoStack([]);

      if (res.event) {
        if (res.event.kind === 'leg_won') {
          const winName =
            res.event.winnerId === (player1?.id ?? cur.player1Id)
              ? player1?.nickname || 'Player 1'
              : player2?.nickname || 'Player 2';
          setLegWonData({
            winnerName: winName,
            legNumber: res.event.legNumber,
            checkoutScore: res.event.checkoutScore,
            p1Legs: res.state.player1LegsWon,
            p2Legs: res.state.player2LegsWon,
          });
        } else if (res.event.kind === 'match_won') {
          const winName =
            res.event.winnerId === (player1?.id ?? cur.player1Id)
              ? player1?.nickname || 'Player 1'
              : player2?.nickname || 'Player 2';
          const wonData = {
            winnerName: winName,
            winnerId: res.event.winnerId,
            p1Legs: res.event.p1Legs,
            p2Legs: res.event.p2Legs,
            checkoutScore: res.event.checkoutScore,
            legNumber: res.event.legNumber ?? cur.currentLeg,
          };
          matchWonDataRef.current = wonData;
          setMatchWonData(wonData);
        }
      }
    },
    [player1, player2]
  );

  // Physical Keyboard Listener (0ms latency, unified with MatchScorerClient)
  useMatchKeyboardInput({
    enabled: !isCricket && phase === 'scoring',
    inputScore,
    inputColumn,
    isSubmitting: false,
    isUndoing: isUndoingRef.current,
    isFinalizing: false,
    isMatchCompleted: session?.status === 'completed',
    canUndo: (session?.throws.length ?? 0) > 0,
    canRedo: redoStack.length > 0,
    isModalOpen: Boolean(
      showStarterResolver ||
      drawTiebreakerData ||
      matchWonData ||
      showResetDialog ||
      showSwapScoresDialog ||
      showGroupStandings ||
      showHistory ||
      showStats ||
      showBoardSwitcher
    ),
    hasLegWonData: Boolean(legWonData),
    onDigitPress: appendDigit,
    onBackspace: deleteDigit,
    onClear: clearInput,
    onSubmitScore: submitScore,
    onManualBust: manualBust,
    onUndo: () => undoLastThrow(false),
    onUndoToInput: () => undoLastThrow(true),
    onRedo: handleRedo,
    onDismissLegWon: () => setLegWonData(null),
    onSwitchColumn: (column) => setInputColumn(column),
    onToggleColumn: () => setInputColumn((prev) => (prev === 'scored' ? 'toGo' : 'scored')),
  });

  return {
    // Phase & Identity
    phase,
    board,
    tournament,
    currentMatch: activeMatchRow,
    player1,
    player2,
    referee: resolvedReferee,
    isAuthorized,
    setIsAuthorized,
    tournamentMatches,
    tournamentPlayers,
    tournamentBoards,

    // Scoring State
    session,
    throws,
    inputScore,
    inputColumn,
    setInputColumn,
    selectedLeg,
    setSelectedLeg,
    previewCalculation,
    activePlayerId,
    isP1Active,
    activeScore,
    p1Checkout,
    p2Checkout,
    matchStats,
    canChangeStarter: !session || session.throws.length === 0,

    // Sync State
    isSyncing,
    isOffline,
    isLanConnected: lanClient.isConnected,
    lanRttMs: lanClient.rttMs,
    isStartingMatch,
    isFinalizingMatch,

    // Dialog & Alerts
    showBoardSwitcher,
    setShowBoardSwitcher,
    showHistory,
    setShowHistory,
    showStats,
    setShowStats,
    showSwapScoresDialog,
    setShowSwapScoresDialog,
    showResetDialog,
    setShowResetDialog,
    showStarterResolver,
    showGroupStandings,
    setShowGroupStandings,
    bustAlert,
    setBustAlert,
    legWonData,
    setLegWonData,
    matchWonData,
    setMatchWonData,
    doublePromptData,
    setDoublePromptData,
    askDartsAtDouble,
    setAskDartsAtDouble,
    drawTiebreakerData,
    setDrawTiebreakerData,

    // Doubles & Rotation
    isDoubles,
    doublesTurn,
    activeThrowerName,
    setDartsAtDouble,

    // Cricket
    isCricket,
    cricketLegState,
    cricketP1Mpr,
    cricketP2Mpr,
    submitCricketTurn,

    // Actions
    appendDigit,
    deleteDigit,
    clearInput,
    handleQuickScore,
    manualBust,
    submitScore,
    undoLastThrow,
    handleRedo,
    canRedo: redoStack.length > 0,
    editThrow,
    setStarter,
    swapScores,
    resolveDraw,
    startMatch,
    returnToIdle,
    resetMatch,
    finalizeMatch,
    reopenMatch,
  };
}
