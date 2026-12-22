import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { fetchMatchSnapshotClient, subscribeToMatch } from '@/lib/supabase/realtime';
import {
  finalizeMatchScorerAction,
  reopenMatchScorerAction,
  resetMatchScorerAction,
  claimMatchScoringAction,
  type ThrowRow,
} from '@/app/match/actions';
import { getStationSessionId, getStationDeviceName } from '@/lib/browser/station-storage';
import {
  appendScoreInput,
  evaluateScoreExpression,
  type ScoreInputMode,
} from '@/domain/match/scorer-expression';
import { getCheckoutGuide } from '@/domain/tournament/checkouts';
import { createTournamentAuthToken } from '@/domain/tournament/password';
import { getDoublesActiveTurn } from '@/domain/match/doubles-rotation';
import {
  calculateMatchLiveStats,
  type PlayerLiveStats,
} from '@/domain/match/stats';
import {
  type CricketDart,
  reconstructCricketLegState,
  calculatePlayerMPR,
  isCricketMode,
  resolveCricketVariant,
} from '@/domain/match/cricket-engine';
import { resolveMatchGameMode } from '@/domain/tournament/bracket-utils';
import { isCurrentTurnBot, computeBotTurnAction } from '@/domain/match/bot/bot-engine';
import {
  isBotPlayerId,
  parseBotLevelFromId,
  getBotProfile,
} from '@/domain/match/bot/bot-profile';
import { loadAdHocMatch, saveAdHocMatch } from '@/lib/browser/adhoc-match-storage';
import {
  createInitialMatchSession,
  reduceMatchSession,
  sessionThrowFromRow,
  sessionThrowToRow,
  sessionStateToMatchRow,
  type MatchSessionState,
} from '@/domain/match/session-engine';
import {
  saveMatchSession,
  loadMatchSession,
  loadMatchSessionSync,
  deleteMatchSession,
} from '@/lib/browser/match-session-storage';
import { useRealtimeFallbackPoll } from '@/hooks/useRealtimeFallbackPoll';
import { useMatchSessionSync } from './useMatchSessionSync';
import type { MatchRow, PlayerRow, TournamentRow } from '@/types/rows';

export type { PlayerLiveStats };

export interface UseMatchScorerOptions {
  initialMatch: MatchRow;
  tournament: TournamentRow;
  player1: PlayerRow | null;
  player2: PlayerRow | null;
  initialThrows: ThrowRow[];
  returnHref?: string;
  onMatchFinalized?: () => void;
  isOrganizer?: boolean;
  isParticipant?: boolean;
  participantPlayerId?: string | null;
  isInitiallyAuthorized?: boolean;
}

export function useMatchScorer({
  initialMatch,
  tournament,
  player1,
  player2,
  initialThrows,
  returnHref,
  onMatchFinalized,
  isOrganizer = false,
  isParticipant = false,
  participantPlayerId = null,
  isInitiallyAuthorized = false,
}: UseMatchScorerOptions) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const localSessionId = useMemo(() => getStationSessionId(), []);
  const [isMounted, setIsMounted] = useState(false);
  const [showTakeOverDialog, setShowTakeOverDialog] = useState(false);
  const [isTakingOver, setIsTakingOver] = useState(false);

  const isAdHoc = tournament.id === 'adhoc' || tournament.bracket_type === 'adhoc';

  // Initialize pure match session state
  const [session, setSession] = useState<MatchSessionState>(() => {
    const effectiveGameMode = resolveMatchGameMode({
      match: initialMatch,
      tournament,
      throws: initialThrows,
    });
    const isModeCricket = isCricketMode(effectiveGameMode);

    const initial = createInitialMatchSession({
      matchId: initialMatch.id,
      tournamentId: tournament.id,
      boardId: initialMatch.board_id,
      stationSessionId: initialMatch.station_session_id || localSessionId,
      activeStationName: initialMatch.active_station_name ?? null,
      stationVersion: initialMatch.station_version != null ? Number(initialMatch.station_version) : 0,
      leaseEpoch: initialMatch.station_lease_epoch != null ? Number(initialMatch.station_lease_epoch) : 1,
      player1Id: initialMatch.player1_id || player1?.id || 'p1',
      player2Id: initialMatch.player2_id || player2?.id || 'p2',
      gameMode: effectiveGameMode,
      legsToWin: initialMatch.legs_to_win,
      tournamentLegsToWin: tournament.legs_to_win,
      starterPlayerId: initialMatch.starter_player_id,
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

    // Synchronously check local storage on mount (0ms synchronous rehydration across refresh)
    const cached = loadMatchSessionSync(initialMatch.id);
    if (cached && cached.stationVersion >= initial.stationVersion && cached.leaseEpoch >= initial.leaseEpoch) {
      return cached;
    }

    if (isAdHoc) {
      const adhoc = loadAdHocMatch(initialMatch.id);
      if (adhoc?.session && adhoc.session.stationVersion >= initial.stationVersion) {
        return adhoc.session;
      }
    }
    return initial;
  });

  const sessionRef = useRef<MatchSessionState>(session);
  sessionRef.current = session;

  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);
  const resyncFromServerRef = useRef<(options?: { force?: boolean }) => Promise<void>>(() => Promise.resolve());

  // Client-mount rehydration verification
  useEffect(() => {
    setIsMounted(true);
    const cached = loadMatchSessionSync(initialMatch.id);
    if (cached && cached.leaseEpoch >= sessionRef.current.leaseEpoch) {
      if (
        cached.stationVersion > sessionRef.current.stationVersion ||
        (!sessionRef.current.starterPlayerId && cached.starterPlayerId) ||
        (sessionRef.current.throws.length === 0 && cached.throws.length > 0)
      ) {
        setSession(cached);
        return;
      }
    }
    if (isAdHoc) {
      const adhoc = loadAdHocMatch(initialMatch.id);
      if (adhoc?.session && adhoc.session.stationVersion > sessionRef.current.stationVersion) {
        setSession(adhoc.session);
      }
    }
  }, [initialMatch.id, isAdHoc, tournament.id]);

  const isParticipantUser = Boolean(
    isParticipant ||
    isOrganizer ||
    isInitiallyAuthorized ||
    (participantPlayerId &&
      (participantPlayerId === initialMatch.player1_id ||
        participantPlayerId === initialMatch.player2_id ||
        participantPlayerId === initialMatch.referee_id))
  );

  const isViewerMode = !isAdHoc && !isParticipantUser && Boolean(
    session.stationSessionId &&
    session.stationSessionId !== localSessionId &&
    session.status !== 'completed' &&
    session.status !== 'walkover'
  );

  const isPlayer2Bot = useMemo(() => {
    const regData = player2?.registration_data as Record<string, unknown> | null;
    return Boolean(
      regData?.is_bot ||
      isBotPlayerId(player2?.id) ||
      isBotPlayerId(session.player2Id)
    );
  }, [player2, session.player2Id]);

  const botLevel = useMemo(() => {
    const regData = player2?.registration_data as Record<string, unknown> | null;
    return (
      (regData?.bot_level as number | undefined) ??
      parseBotLevelFromId(session.player2Id)
    );
  }, [player2, session.player2Id]);

  const botProfile = useMemo(() => getBotProfile(botLevel), [botLevel]);

  const isBotTurn = Boolean(
    isAdHoc &&
    session.status === 'in_progress' &&
    ((isPlayer2Bot && session.currentTurnPlayerId === session.player2Id) ||
      isCurrentTurnBot(session, session.player2Id))
  );

  // Automatically claim scoring lease if no station has claimed it yet
  const claimAttemptedRef = useRef(false);
  useEffect(() => {
    if (claimAttemptedRef.current) return;
    if (
      !initialMatch.station_session_id &&
      (session.status === 'in_progress' || session.status === 'calling')
    ) {
      claimAttemptedRef.current = true;
      void claimMatchScoringAction(
        session.matchId,
        localSessionId,
        getStationDeviceName(),
        false
      ).then((res) => {
        if (res.success) {
          if (res.status === 'granted') {
            setSession((prev) => ({
              ...prev,
              stationSessionId: localSessionId,
              activeStationName: getStationDeviceName(),
              leaseEpoch: res.leaseEpoch ?? prev.leaseEpoch,
            }));
          } else if (res.status === 'claimed_by_other') {
            setSession((prev) => ({
              ...prev,
              stationSessionId: res.currentStationSessionId || '00000000-0000-0000-0000-000000000000',
              activeStationName: res.currentStationName ?? null,
              leaseEpoch: res.currentLeaseEpoch ?? prev.leaseEpoch,
            }));
            void resyncFromServerRef.current({ force: true });
          }
        }
      });
    }
  }, [initialMatch.station_session_id, session.matchId, session.status, localSessionId]);

  // Rehydrate from IndexedDB on client mount if local cache has newer stationVersion
  useEffect(() => {
    let isCancelled = false;
    void loadMatchSession(initialMatch.id).then((cached) => {
      if (isCancelled || !cached) return;
      setSession((prev) => {
        if (cached.leaseEpoch >= prev.leaseEpoch && cached.stationVersion > prev.stationVersion) {
          return cached;
        }
        return prev;
      });
    });
    return () => {
      isCancelled = true;
    };
  }, [initialMatch.id]);

  // Persist session to IndexedDB whenever session changes
  useEffect(() => {
    void saveMatchSession(session);
  }, [session]);

  // Persist ad-hoc session to localStorage whenever session changes
  useEffect(() => {
    if (!isAdHoc) return;
    const existing = loadAdHocMatch(session.matchId);
    if (existing) {
      saveAdHocMatch(session, existing.config);
    }
  }, [isAdHoc, session]);

  // Input state
  const [inputScore, setInputScoreState] = useState<string>('');
  const inputIsRestoredRef = useRef(false);
  const setInputScore: typeof setInputScoreState = (value) => {
    inputIsRestoredRef.current = false;
    setInputScoreState(value);
  };

  const isSubmitting = false;
  const isUndoingRef = useRef(false);
  const [isUndoing, setIsUndoing] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [isStartingMatch, setIsStartingMatch] = useState(false);
  const [isReopeningMatch, setIsReopeningMatch] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Overlays & alerts
  const [bustAlert, setBustAlert] = useState<{
    restoredScore: number;
    playerNickname: string;
  } | null>(null);

  const [legWonData, setLegWonData] = useState<{
    winnerName: string;
    legNumber: number;
    checkoutScore: number;
  } | null>(null);

  const [matchWonData, setMatchWonData] = useState<{
    winnerName: string;
    winnerId: string;
    p1Legs: number;
    p2Legs: number;
    checkoutScore?: number;
  } | null>(() => {
    const legsToWin = initialMatch.legs_to_win || tournament.legs_to_win || 3;
    const p1Won = initialMatch.player1_legs_won >= legsToWin;
    const p2Won = initialMatch.player2_legs_won >= legsToWin;
    const resolvedWinnerId =
      initialMatch.winner_id ||
      (p1Won ? initialMatch.player1_id || player1?.id : p2Won ? initialMatch.player2_id || player2?.id : null);
    if ((initialMatch.status === 'completed' || p1Won || p2Won) && resolvedWinnerId) {
      const winP = resolvedWinnerId === player1?.id ? player1 : player2;
      return {
        winnerName: winP?.nickname || 'Champion',
        winnerId: resolvedWinnerId,
        p1Legs: initialMatch.player1_legs_won,
        p2Legs: initialMatch.player2_legs_won,
      };
    }
    return null;
  });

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
    isAdHoc ? true : Boolean(tournament.ask_darts_at_double)
  );

  // Background Snapshot Sync Hook (replaces old throw-by-throw offline queue)
  const sync = useMatchSessionSync({
    session,
    isAuthoritative: !isViewerMode,
    isPendingFinalizeConfirmation: Boolean(matchWonData),
    onOutdatedVersion: () => {
      // Local version was behind or concurrent with server; catch up to cloud authoritative snapshot
      void resyncFromServerRef.current({ force: true });
    },
    onLeaseSuperseded: (serverEpoch, stationName) => {
      triggerHaptic(50);
      setSession((prev) => ({
        ...prev,
        stationSessionId: '00000000-0000-0000-0000-000000000000',
        leaseEpoch: serverEpoch,
        activeStationName: stationName || null,
      }));
      setErrorMessage(
        stationName
          ? `Scoring lease was claimed by "${stationName}" (Epoch ${serverEpoch}).`
          : `Scoring lease was superseded on another device.`
      );
      void resyncFromServer({ force: true });
    },
  });

  const [showHistory, setShowHistory] = useState(false);
  const [showStats, setShowStats] = useState(false);

  // Derived MatchRow and ThrowRow[] representation for UI consumers
  const match: MatchRow = useMemo(() => {
    return sessionStateToMatchRow(session, initialMatch.board_id);
  }, [session, initialMatch.board_id]);

  const throws: ThrowRow[] = useMemo(() => {
    return session.throws.map(sessionThrowToRow);
  }, [session.throws]);

  const legsToWin = session.legsToWin;
  const maxTurnsPerLeg = session.maxTurnsPerLeg;

  const currentRoundNumber = useMemo(() => {
    const currentLegThrows = session.throws.filter((th) => th.legNumber === session.currentLeg);
    return Math.floor(currentLegThrows.length / 2) + 1;
  }, [session.throws, session.currentLeg]);

  const showStarterResolver = Boolean(
    isMounted &&
    tournament.who_starts_resolver &&
    !session.starterPlayerId &&
    session.throws.length === 0 &&
    session.status !== 'completed'
  );

  // Live match statistics for both players
  const matchStats = useMemo(() => {
    return calculateMatchLiveStats(
      player1?.id,
      player2?.id,
      throws,
      session.currentLeg
    );
  }, [player1?.id, player2?.id, throws, session.currentLeg]);

  const p1Stats = matchStats.player1;
  const p2Stats = matchStats.player2;

  // Active Thrower Determination
  const activePlayerId = session.currentTurnPlayerId || session.player1Id;
  const isP1Active = activePlayerId === session.player1Id;
  const activePlayer = isP1Active ? player1 : player2;
  const activeScore = isP1Active ? session.player1Score : session.player2Score;

  const isDoubles = session.teamFormat === 'doubles';
  const rotationMode = session.doublesRotationMode;

  const doublesTurn = useMemo(() => {
    if (!isDoubles) return null;
    const throwsInLeg = session.throws.filter((th) => th.legNumber === session.currentLeg).length;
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

  const activeThrowerName = doublesTurn ? doublesTurn.activePlayerName : activePlayer?.nickname || 'Player';
  const activeThrowerSlot: 1 | 2 = doublesTurn ? doublesTurn.activeSlot : (session.currentThrowerSlot ?? 1);

  // Realtime subscription with Echo Suppression
  const resyncFromServer = useCallback(async (options?: { force?: boolean }) => {
    if (isAdHoc) return;
    // Only re-sync if there are NO pending unsynced local mutations, unless forced (takeover/superseded/evicted)
    if (!options?.force && sync.hasPendingSync) return;
    const current = sessionRef.current;
    const snapshot = await fetchMatchSnapshotClient(current.matchId);
    if (!snapshot.match) return;

    const serverVer = snapshot.match.station_version != null ? Number(snapshot.match.station_version) : 0;
    const serverEpoch = snapshot.match.station_lease_epoch != null ? Number(snapshot.match.station_lease_epoch) : 1;
    const isMasterWriter =
      current.stationSessionId === localSessionId &&
      (!snapshot.match.station_session_id || snapshot.match.station_session_id === localSessionId);

    const isTakeover =
      serverEpoch > current.leaseEpoch ||
      (!isParticipantUser && Boolean(snapshot.match.station_session_id && snapshot.match.station_session_id !== localSessionId));
    const isExternalReset =
      snapshot.match.status === 'completed' ||
      snapshot.match.status === 'walkover' ||
      (current.status !== 'pending' && snapshot.match.status === 'pending');

    const isLocalAhead =
      isMasterWriter &&
      serverEpoch <= current.leaseEpoch &&
      (serverVer < current.stationVersion || sync.hasPendingSync || sync.isSyncing);

    // If this device is the master writer with pending/optimistic local throws,
    // NEVER overwrite with a lagging/stale server snapshot.
    if (isLocalAhead && !isTakeover && !isExternalReset) {
      return;
    }

    // Viewer protection: Ignore stale, out-of-order packets that arrived late over slow internet
    const isViewerStale =
      !isMasterWriter &&
      serverEpoch <= current.leaseEpoch &&
      serverVer < current.stationVersion;

    if (isViewerStale && !isExternalReset) {
      return;
    }

    if (isTakeover || (options?.force && !isLocalAhead)) {
      const nextThrows = (snapshot.throws || []).map((th) => sessionThrowFromRow(th as unknown as ThrowRow));
      setSession((prev) => {
        const next: MatchSessionState = {
          ...prev,
          status: (snapshot.match!.status as MatchSessionState['status']) || prev.status,
          winnerId: snapshot.match!.winner_id ?? null,
          player1Score: snapshot.match!.player1_score,
          player2Score: snapshot.match!.player2_score,
          player1LegsWon: snapshot.match!.player1_legs_won,
          player2LegsWon: snapshot.match!.player2_legs_won,
          currentLeg: snapshot.match!.current_leg,
          currentTurnPlayerId: snapshot.match!.current_turn_player_id || prev.currentTurnPlayerId,
          currentThrowerSlot: (snapshot.match!.current_thrower_slot as 1 | 2 | null) ?? prev.currentThrowerSlot,
          starterPlayerId: snapshot.match!.starter_player_id ?? null,
          stationVersion: serverVer,
          leaseEpoch: serverEpoch,
          stationSessionId: snapshot.match!.station_session_id || prev.stationSessionId,
          activeStationName: snapshot.match!.active_station_name ?? null,
          throws: nextThrows,
        };
        sessionRef.current = next;
        return next;
      });
      sync.resetSyncedVersion(serverVer);
      if (nextThrows.length === 0) {
        void deleteMatchSession(current.matchId);
        setMatchWonData(null);
        setLegWonData(null);
        setDrawTiebreakerData(null);
        setBustAlert(null);
        setInputScore('');
      } else if (
        snapshot.match!.player1_legs_won >= current.legsToWin ||
        snapshot.match!.player2_legs_won >= current.legsToWin
      ) {
        const winnerId =
          snapshot.match!.winner_id ||
          (snapshot.match!.player1_legs_won >= current.legsToWin ? current.player1Id : current.player2Id);
        const winP = winnerId === player1?.id ? player1 : player2;
        setMatchWonData({
          winnerName: winP?.nickname || 'Champion',
          winnerId,
          p1Legs: snapshot.match!.player1_legs_won,
          p2Legs: snapshot.match!.player2_legs_won,
        });
      }
      return;
    }

    if (isExternalReset) {
      const nextThrows = (snapshot.throws || []).map((th) => sessionThrowFromRow(th as unknown as ThrowRow));
      setSession((prev) => {
        const next: MatchSessionState = {
          ...prev,
          status: snapshot.match!.status as MatchSessionState['status'],
          winnerId: snapshot.match!.winner_id ?? null,
          player1Score: snapshot.match!.player1_score,
          player2Score: snapshot.match!.player2_score,
          player1LegsWon: snapshot.match!.player1_legs_won,
          player2LegsWon: snapshot.match!.player2_legs_won,
          currentLeg: snapshot.match!.current_leg,
          currentTurnPlayerId: snapshot.match!.current_turn_player_id || prev.currentTurnPlayerId,
          currentThrowerSlot: (snapshot.match!.current_thrower_slot as 1 | 2 | null) ?? prev.currentThrowerSlot,
          starterPlayerId: snapshot.match!.starter_player_id ?? null,
          stationVersion: serverVer,
          leaseEpoch: Math.max(prev.leaseEpoch, serverEpoch),
          throws: nextThrows,
        };
        sessionRef.current = next;
        return next;
      });
      sync.resetSyncedVersion(serverVer);
      if (nextThrows.length === 0) {
        void deleteMatchSession(current.matchId);
        setMatchWonData(null);
        setLegWonData(null);
        setDrawTiebreakerData(null);
        setBustAlert(null);
        setInputScore('');
      }
      return;
    }

    // The active master station is authoritative for scores & throws; never overwrite with older/equal server snapshot
    if (isMasterWriter && !isParticipantUser) {
      return;
    }

    // Viewer station or peer participant station: catch up to cloud if server has advanced
    if (serverVer > current.stationVersion || serverEpoch > current.leaseEpoch) {
      setSession((prev) => {
        const next = {
          ...prev,
          status: (snapshot.match!.status as MatchSessionState['status']) || prev.status,
          player1Score: snapshot.match!.player1_score,
          player2Score: snapshot.match!.player2_score,
          player1LegsWon: snapshot.match!.player1_legs_won,
          player2LegsWon: snapshot.match!.player2_legs_won,
          currentLeg: snapshot.match!.current_leg,
          currentTurnPlayerId: snapshot.match!.current_turn_player_id || prev.currentTurnPlayerId,
          currentThrowerSlot: (snapshot.match!.current_thrower_slot as 1 | 2 | null) ?? prev.currentThrowerSlot,
          starterPlayerId: snapshot.match!.starter_player_id || prev.starterPlayerId,
          stationVersion: serverVer,
          leaseEpoch: serverEpoch,
          stationSessionId: snapshot.match!.station_session_id || prev.stationSessionId,
          activeStationName: snapshot.match!.active_station_name ?? null,
          throws: (snapshot.throws || []).map((th) => sessionThrowFromRow(th as unknown as ThrowRow)),
        };
        sessionRef.current = next;
        return next;
      });
      sync.resetSyncedVersion(serverVer);
    }
  }, [sync, localSessionId, isAdHoc, isParticipantUser]);
  resyncFromServerRef.current = resyncFromServer;

  useEffect(() => {
    if (isAdHoc) return;
    // Resync goes through its ref: it changes on every render, and resubscribing each time would churn the channel
    const unsubscribe = subscribeToMatch(session.matchId, {
      onMatchUpdate: (updated) => {
        const serverEpoch = updated.station_lease_epoch != null ? Number(updated.station_lease_epoch) : 1;
        const serverVer = updated.station_version != null ? Number(updated.station_version) : 0;

        // Echo suppression: Ignore broadcasts originated by our own station session at same/older epoch & version
        if (
          updated.station_session_id === localSessionId &&
          serverEpoch <= sessionRef.current.leaseEpoch &&
          serverVer <= sessionRef.current.stationVersion &&
          updated.status === sessionRef.current.status
        ) {
          return;
        }

        const cur = sessionRef.current;
        const isMaster =
          cur.stationSessionId === localSessionId &&
          (!updated.station_session_id || updated.station_session_id === localSessionId);

        // When this device is master and ahead of the incoming packet, ignore lagging echo
        if (isMaster && serverEpoch <= cur.leaseEpoch && serverVer <= cur.stationVersion) {
          return;
        }

        // For viewers, ignore stale packets that arrived out-of-order over slow internet
        if (!isMaster && serverEpoch <= cur.leaseEpoch && serverVer < cur.stationVersion) {
          return;
        }

        const isTurnChanged =
          Boolean(updated.current_turn_player_id && updated.current_turn_player_id !== cur.currentTurnPlayerId) ||
          Boolean(updated.current_thrower_slot != null && updated.current_thrower_slot !== cur.currentThrowerSlot);

        if (serverEpoch > cur.leaseEpoch || serverVer > cur.stationVersion) {
          void resyncFromServerRef.current({ force: true });
        } else if (!isMaster && isTurnChanged && serverVer >= cur.stationVersion) {
          void resyncFromServerRef.current({ force: true });
        } else if (
          updated.status === 'walkover' ||
          updated.status === 'completed' ||
          (cur.status !== 'pending' && updated.status === 'pending')
        ) {
          void resyncFromServerRef.current({ force: true });
        }
      },
      onThrowInserted: () => {
        void resyncFromServerRef.current({ force: true });
      },
      onThrowUpdated: () => {
        void resyncFromServerRef.current({ force: true });
      },
      onThrowDeleted: () => {
        void resyncFromServerRef.current({ force: true });
      },
      onConnectionChange: (connected) => {
        setIsRealtimeConnected(connected);
        // Master station does not pull on reconnect; its useMatchSessionSync will flush local authoritative snapshot.
        // Viewers should pull on reconnect to catch up with the master station.
        if (connected && sessionRef.current.stationSessionId !== localSessionId) {
          void resyncFromServerRef.current({ force: true });
        }
      },
    });
    return () => {
      unsubscribe();
      setIsRealtimeConnected(false);
    };
  }, [session.matchId, localSessionId, isAdHoc]);

  // Periodic poll to catch up if realtime dropped packets or tab was in background
  useRealtimeFallbackPoll(
    async (isActive) => {
      const cur = sessionRef.current;
      if (!cur || cur.status === 'completed' || cur.status === 'walkover') return;
      // Do not poll-override if user is actively entering a score or has pending in-flight sync
      if (inputScore !== '' || sync.hasPendingSync || sync.isSyncing) return;

      const snapshot = await fetchMatchSnapshotClient(cur.matchId);
      if (!isActive() || !snapshot.match) return;
      const sVer = snapshot.match.station_version != null ? Number(snapshot.match.station_version) : 0;
      const sEpoch = snapshot.match.station_lease_epoch != null ? Number(snapshot.match.station_lease_epoch) : 1;

      // Only pull if cloud has strictly advanced or lease changed
      if (sEpoch > cur.leaseEpoch || sVer > cur.stationVersion) {
        void resyncFromServerRef.current({ force: true });
      }
    },
    isRealtimeConnected,
    !isAdHoc
  );

  const handleTakeOverScoring = useCallback(async () => {
    setIsTakingOver(true);
    try {
      const res = await claimMatchScoringAction(
        session.matchId,
        localSessionId,
        getStationDeviceName(),
        true
      );
      if (!res.success) {
        setErrorMessage(res.error || 'Failed to take over match scoring.');
        return;
      }
      const nextEpoch = res.leaseEpoch ?? session.leaseEpoch + 1;
      const snapshot = await fetchMatchSnapshotClient(session.matchId);
      if (snapshot.match) {
        const serverVer = snapshot.match.station_version != null ? Number(snapshot.match.station_version) : 0;
        setSession((prev) => ({
          ...prev,
          status: (snapshot.match!.status as MatchSessionState['status']) || prev.status,
          player1Score: snapshot.match!.player1_score,
          player2Score: snapshot.match!.player2_score,
          player1LegsWon: snapshot.match!.player1_legs_won,
          player2LegsWon: snapshot.match!.player2_legs_won,
          currentLeg: snapshot.match!.current_leg,
          currentTurnPlayerId: snapshot.match!.current_turn_player_id || prev.currentTurnPlayerId,
          stationVersion: serverVer,
          stationSessionId: localSessionId,
          activeStationName: getStationDeviceName(),
          leaseEpoch: nextEpoch,
          throws: (snapshot.throws || []).map((th) => sessionThrowFromRow(th as unknown as ThrowRow)),
        }));
        sync.resetSyncedVersion(serverVer);
      } else {
        setSession((prev) => ({
          ...prev,
          stationSessionId: localSessionId,
          activeStationName: getStationDeviceName(),
          leaseEpoch: nextEpoch,
        }));
      }
      setShowTakeOverDialog(false);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Takeover failed.');
    } finally {
      setIsTakingOver(false);
    }
  }, [session.matchId, session.leaseEpoch, localSessionId, sync]);

  // Haptic feedback helper
  const triggerHaptic = (duration = 10) => {
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(duration);
      } catch {
        // Ignore if unsupported
      }
    }
  };

  // Input column target: 'scored' (default turn score) or 'toGo' (remaining score)
  const [inputColumn, setInputColumn] = useState<ScoreInputMode>('scored');

  // Forward-filling redo queue of undone inputs
  const [redoStack, setRedoStack] = useState<Array<{
    points: number;
    rawExpression?: string;
    mode: ScoreInputMode;
  }>>([]);
  const throwExpressionMapRef = useRef<Map<string, { rawExpression: string; mode: ScoreInputMode }>>(new Map());

  // Live calculation of remaining score preview and expression evaluation
  const parsedExpression = useMemo(() => {
    if (inputScore === '') return null;
    return evaluateScoreExpression(inputScore, activeScore, { mode: inputColumn });
  }, [inputScore, activeScore, inputColumn]);

  const enteredNum = parsedExpression?.pointsScored ?? null;

  const previewCalculation = useMemo(() => {
    if (!parsedExpression) return null;
    return {
      isValid: parsedExpression.isValid,
      isBust: parsedExpression.isBust,
      isWinningCheckout: parsedExpression.isWinningCheckout,
      scoreAfter: parsedExpression.scoreAfter ?? activeScore,
      reason: parsedExpression.errorMessage,
      mode: parsedExpression.mode,
      pointsScored: parsedExpression.pointsScored,
      targetRemaining: parsedExpression.targetRemaining,
    };
  }, [parsedExpression, activeScore]);

  // Checkout hints
  const p1Checkout = getCheckoutGuide(session.player1Score);
  const p2Checkout = getCheckoutGuide(session.player2Score);

  const isCricket = useMemo(() => {
    if (session.gameMode) {
      return isCricketMode(session.gameMode);
    }
    return isCricketMode(
      resolveMatchGameMode({
        match: initialMatch,
        tournament,
        throws: session.throws,
      })
    );
  }, [session.gameMode, initialMatch, tournament, session.throws]);

  const cricketLegState = useMemo(() => {
    if (!isCricket) return null;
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
  }, [isCricket, session.throws, session.currentLeg, session.player1Id, session.gameMode]);

  const cricketP1Mpr = useMemo(() => {
    if (!isCricket) return 0;
    return calculatePlayerMPR(session.throws, session.player1Id);
  }, [isCricket, session.throws, session.player1Id]);

  const cricketP2Mpr = useMemo(() => {
    if (!isCricket) return 0;
    return calculatePlayerMPR(session.throws, session.player2Id);
  }, [isCricket, session.throws, session.player2Id]);

  // Keypad Handlers
  const handleDigitPress = (digit: string) => {
    if (isViewerMode) {
      setShowTakeOverDialog(true);
      return;
    }
    if (isBotTurn) return;
    triggerHaptic(10);
    setErrorMessage(null);
    const base = inputIsRestoredRef.current ? '' : inputScore;
    if (digit === '=' && base === '') {
      setInputColumn('toGo');
    }
    setInputScore(appendScoreInput(base, digit, { mode: inputColumn }));
  };

  const handleClear = () => {
    if (isViewerMode) {
      setShowTakeOverDialog(true);
      return;
    }
    if (isBotTurn) return;
    triggerHaptic(12);
    setInputScore('');
    setInputColumn('scored');
    setErrorMessage(null);
  };

  const handleBackspace = () => {
    if (isViewerMode) {
      setShowTakeOverDialog(true);
      return;
    }
    if (isBotTurn) return;
    triggerHaptic(8);
    setInputScore((prev) => prev.slice(0, -1));
    setErrorMessage(null);
  };

  const handleQuickScore = (val: number) => {
    if (isViewerMode) {
      setShowTakeOverDialog(true);
      return;
    }
    if (isBotTurn) return;
    triggerHaptic(12);
    setErrorMessage(null);
    setInputColumn('scored');
    setInputScore(val.toString());
  };

  const handleSelectInputColumn = (col: ScoreInputMode) => {
    if (isViewerMode) {
      setShowTakeOverDialog(true);
      return;
    }
    if (isBotTurn) return;
    if (col === inputColumn) return;
    triggerHaptic(10);
    setInputColumn(col);
    setErrorMessage(null);
  };

  const handleToggleInputColumn = () => {
    handleSelectInputColumn(inputColumn === 'scored' ? 'toGo' : 'scored');
  };

  // Start match handler for calling matches (0ms local transition)
  const handleStartMatch = async () => {
    if (sessionRef.current.status !== 'calling' || isStartingMatch) return;
    if (isViewerMode) {
      setShowTakeOverDialog(true);
      return;
    }
    setIsStartingMatch(true);
    setErrorMessage(null);
    triggerHaptic(20);

    const res = reduceMatchSession(sessionRef.current, { type: 'START_MATCH' });
    sessionRef.current = res.state;
    setSession(res.state);
    setIsStartingMatch(false);
  };

  // Submit Score Handler (0ms instant synchronous execution)
  const handleSubmitScore = async () => {
    if (isViewerMode) {
      setShowTakeOverDialog(true);
      return;
    }
    if (isBotTurn) return;
    if (inputScore === '' || enteredNum === null) return;

    if (!parsedExpression?.isValid) {
      setErrorMessage(parsedExpression?.errorMessage || 'Invalid score.');
      return;
    }

    if (enteredNum < 0 || enteredNum > 180) {
      setErrorMessage('Score must be between 0 and 180.');
      return;
    }

    setErrorMessage(null);
    triggerHaptic(15);
    const curSession = sessionRef.current;
    const isP1 = (curSession.currentTurnPlayerId || curSession.player1Id) === curSession.player1Id;
    const activeScoreBefore = isP1 ? curSession.player1Score : curSession.player2Score;
    const currentActivePlayer = isP1 ? player1 : player2;
    const activePlayerName = currentActivePlayer?.nickname || 'Player';
    const submittedExpression = inputScore;
    const submittedMode = inputColumn;
    setInputScore('');
    setInputColumn('scored');

    const res = reduceMatchSession(curSession, {
      type: 'RECORD_THROW',
      points: enteredNum,
    });

    if (res.error) {
      triggerHaptic(50);
      setErrorMessage(res.error);
      return;
    }

    if (res.state.throws[0]) {
      throwExpressionMapRef.current.set(res.state.throws[0].id, {
        rawExpression: submittedExpression,
        mode: submittedMode,
      });
    }
    // Submitting a new score creates a new timeline branch, resetting forward redo queue
    setRedoStack([]);

    sessionRef.current = res.state;
    setSession(res.state);

    if (res.event) {
      switch (res.event.kind) {
        case 'bust':
          triggerHaptic(40);
          setBustAlert({
            restoredScore: res.event.restoredScore,
            playerNickname: activePlayer?.nickname || 'Player',
          });
          setTimeout(() => setBustAlert(null), 2500);
          break;

        case 'leg_won':
          triggerHaptic(30);
          setLegWonData({
            winnerName: activePlayer?.nickname || 'Player',
            legNumber: res.event.legNumber,
            checkoutScore: res.event.checkoutScore,
          });
          break;

        case 'match_won':
          triggerHaptic(60);
          setMatchWonData({
            winnerName: activePlayer?.nickname || 'Champion',
            winnerId: res.event.winnerId,
            p1Legs: res.event.p1Legs,
            p2Legs: res.event.p2Legs,
            checkoutScore: res.event.checkoutScore ?? enteredNum ?? undefined,
          });
          break;

        case 'leg_draw':
          triggerHaptic(40);
          setDrawTiebreakerData({
            tiedScore: res.event.tiedScore,
            roundNumber: res.event.roundNumber,
          });
          break;
      }
    }

    if (
      askDartsAtDouble &&
      activeScoreBefore <= 50 &&
      res.state.status === 'in_progress' &&
      res.event?.kind !== 'leg_won' &&
      res.event?.kind !== 'match_won' &&
      !isBotTurn &&
      !isViewerMode &&
      res.state.throws[0]
    ) {
      setDoublePromptData({
        throwId: res.state.throws[0].id,
        scoreBefore: activeScoreBefore,
        playerNickname: activePlayerName,
      });
    }
  };

  // Submit Cricket Turn Handler (0ms instant execution)
  const handleSubmitCricketTurn = async (darts: CricketDart[]) => {
    if (isViewerMode) {
      setShowTakeOverDialog(true);
      return;
    }
    if (isBotTurn) return;
    if (darts.length === 0) return;

    setErrorMessage(null);
    triggerHaptic(15);

    const curSession = sessionRef.current;
    const variant = resolveCricketVariant(curSession.gameMode);
    const res = reduceMatchSession(curSession, {
      type: 'RECORD_CRICKET_TURN',
      darts,
      variant,
    });

    if (res.error) {
      triggerHaptic(50);
      setErrorMessage(res.error);
      return;
    }

    setRedoStack([]);
    sessionRef.current = res.state;
    setSession(res.state);

    if (res.event) {
      switch (res.event.kind) {
        case 'leg_won':
          triggerHaptic(30);
          setLegWonData({
            winnerName: activePlayer?.nickname || 'Player',
            legNumber: res.event.legNumber,
            checkoutScore: res.event.checkoutScore,
          });
          break;
        case 'match_won':
          triggerHaptic(60);
          setMatchWonData({
            winnerName: activePlayer?.nickname || 'Champion',
            winnerId: res.event.winnerId,
            p1Legs: res.event.p1Legs,
            p2Legs: res.event.p2Legs,
            checkoutScore: res.event.checkoutScore ?? undefined,
          });
          break;
      }
    }
  };

  // Manual Bust Handler (0ms instant execution)
  const handleManualBust = async () => {
    if (isViewerMode) {
      setShowTakeOverDialog(true);
      return;
    }
    if (isBotTurn) return;
    setErrorMessage(null);
    triggerHaptic(30);
    const curSession = sessionRef.current;
    const isP1 = (curSession.currentTurnPlayerId || curSession.player1Id) === curSession.player1Id;
    const activeScoreBefore = isP1 ? curSession.player1Score : curSession.player2Score;
    const currentActivePlayer = isP1 ? player1 : player2;
    const activePlayerName = currentActivePlayer?.nickname || 'Player';
    setInputScore('');

    const res = reduceMatchSession(curSession, {
      type: 'RECORD_THROW',
      points: 0,
      isManualBust: true,
    });

    if (res.error) {
      setErrorMessage(res.error);
      return;
    }

    sessionRef.current = res.state;
    setSession(res.state);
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
  };

  const botTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Automated bot turn execution for ad-hoc matches
  useEffect(() => {
    if (!isAdHoc) return;
    if (session.status !== 'in_progress') return;
    if (!isBotTurn) return;
    if (matchWonData || legWonData) return;

    botTimeoutRef.current = setTimeout(() => {
      const current = sessionRef.current;
      const currentIsBotTurn =
        current.status === 'in_progress' &&
        ((isPlayer2Bot && current.currentTurnPlayerId === current.player2Id) ||
          isCurrentTurnBot(current, current.player2Id));
      if (!currentIsBotTurn) return;

      const botTurn = computeBotTurnAction(current, {
        customProfile: botProfile,
        botPlayerId: current.player2Id,
        botLevel,
      });
      if (!botTurn) return;

      let res;
      if (botTurn.kind === 'x01') {
        res = reduceMatchSession(current, {
          type: 'RECORD_THROW',
          points: botTurn.points,
          dartsThrown: botTurn.dartsUsed,
        });
      } else {
        res = reduceMatchSession(current, {
          type: 'RECORD_CRICKET_TURN',
          darts: botTurn.darts,
        });
      }

      if (res.error) {
        console.error('Bot turn calculation error:', res.error);
        return;
      }

      setRedoStack([]);
      setSession(res.state);

      if (res.event) {
        switch (res.event.kind) {
          case 'bust':
            triggerHaptic(40);
            setBustAlert({
              restoredScore: res.event.restoredScore,
              playerNickname: activePlayer?.nickname || 'DartBot',
            });
            setTimeout(() => setBustAlert(null), 2500);
            break;

          case 'leg_won':
            triggerHaptic(30);
            setLegWonData({
              winnerName: activePlayer?.nickname || 'DartBot',
              legNumber: res.event.legNumber,
              checkoutScore: res.event.checkoutScore,
            });
            break;

          case 'match_won':
            triggerHaptic(60);
            setMatchWonData({
              winnerName: activePlayer?.nickname || 'DartBot',
              winnerId: res.event.winnerId,
              p1Legs: res.event.p1Legs,
              p2Legs: res.event.p2Legs,
              checkoutScore: res.event.checkoutScore ?? (botTurn.kind === 'x01' ? botTurn.points : undefined),
            });
            break;

          case 'leg_draw':
            triggerHaptic(40);
            setDrawTiebreakerData({
              tiedScore: res.event.tiedScore,
              roundNumber: res.event.roundNumber,
            });
            break;
        }
      }
    }, 1200);

    return () => {
      if (botTimeoutRef.current) {
        clearTimeout(botTimeoutRef.current);
        botTimeoutRef.current = null;
      }
    };
  }, [
    isAdHoc,
    session,
    matchWonData,
    legWonData,
    activePlayer?.nickname,
    isBotTurn,
    isPlayer2Bot,
    botProfile,
    botLevel,
  ]);

  // Undo Handler (0ms instant rollback, zero network roundtrip)
  const handleUndo = async (restoreToInput?: boolean | unknown) => {
    if (isViewerMode || isUndoingRef.current) {
      if (isViewerMode) setShowTakeOverDialog(true);
      return;
    }
    if (botTimeoutRef.current) {
      clearTimeout(botTimeoutRef.current);
      botTimeoutRef.current = null;
    }
    const curSession = sessionRef.current;
    if (curSession.throws.length === 0) return;

    const throwToUndo = curSession.throws[0];
    const meta = throwToUndo ? throwExpressionMapRef.current.get(throwToUndo.id) : undefined;

    isUndoingRef.current = true;
    setIsUndoing(true);
    try {
      setErrorMessage(null);
      triggerHaptic(20);

      const res = reduceMatchSession(curSession, { type: 'UNDO_LAST_THROW' });
      if (res.error) {
        setErrorMessage(res.error);
        return;
      }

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

      sessionRef.current = res.state;
      setSession(res.state);
      setLegWonData(null);
      setMatchWonData(null);
      setDrawTiebreakerData(null);
      setBustAlert(null);

      if (restoreToInput === true && res.event?.kind === 'undone' && res.event.restoredPoints != null) {
        setInputScore(meta?.rawExpression || String(res.event.restoredPoints));
        setInputColumn(meta?.mode || 'scored');
        inputIsRestoredRef.current = true;
      } else {
        setInputScore('');
        setInputColumn('scored');
      }
    } finally {
      isUndoingRef.current = false;
      setIsUndoing(false);
    }
  };

  // Redo Handler (Re-commits the undone throw and advances focus forward)
  const handleRedo = async () => {
    if (isViewerMode || isUndoingRef.current) {
      if (isViewerMode) setShowTakeOverDialog(true);
      return;
    }
    if (redoStack.length === 0) return;

    triggerHaptic(15);
    setErrorMessage(null);

    const [nextRedo, ...remaining] = redoStack;
    setRedoStack(remaining);

    const curSession = sessionRef.current;
    // Commit the undone throw back into the match session
    const res = reduceMatchSession(curSession, {
      type: 'RECORD_THROW',
      points: nextRedo.points,
    });

    if (res.error) {
      triggerHaptic(50);
      setErrorMessage(res.error);
      return;
    }

    if (res.state.throws[0]) {
      throwExpressionMapRef.current.set(res.state.throws[0].id, {
        rawExpression: nextRedo.rawExpression || String(nextRedo.points),
        mode: nextRedo.mode || 'scored',
      });
    }

    sessionRef.current = res.state;
    setSession(res.state);

    // If there is another undone throw forward in the queue, forward-fill the newly focused input
    if (remaining.length > 0) {
      const nextForward = remaining[0];
      setInputColumn(nextForward.mode || 'scored');
      setInputScore(nextForward.rawExpression || String(nextForward.points));
      inputIsRestoredRef.current = true;
    } else {
      setInputScore('');
      setInputColumn('scored');
      inputIsRestoredRef.current = false;
    }

    // Handle session events
    if (res.event) {
      switch (res.event.kind) {
        case 'bust':
          triggerHaptic(40);
          setBustAlert({
            restoredScore: res.event.restoredScore,
            playerNickname: activePlayer?.nickname || 'Player',
          });
          setTimeout(() => setBustAlert(null), 2500);
          break;

        case 'leg_won':
          triggerHaptic(30);
          setLegWonData({
            winnerName: activePlayer?.nickname || 'Player',
            legNumber: res.event.legNumber,
            checkoutScore: res.event.checkoutScore,
          });
          break;

        case 'match_won':
          triggerHaptic(60);
          setMatchWonData({
            winnerName: activePlayer?.nickname || 'Champion',
            winnerId: res.event.winnerId,
            p1Legs: res.event.p1Legs,
            p2Legs: res.event.p2Legs,
            checkoutScore: res.event.checkoutScore ?? nextRedo.points ?? undefined,
          });
          break;

        case 'leg_draw':
          triggerHaptic(40);
          setDrawTiebreakerData({
            tiedScore: res.event.tiedScore,
            roundNumber: res.event.roundNumber,
          });
          break;
      }
    }
  };

  // Edit Past Throw Handler (0ms retroactive recalculation, 100% offline capable)
  const handleEditThrow = async (throwId: string, points: number): Promise<boolean> => {
    if (isViewerMode) {
      setShowTakeOverDialog(true);
      return false;
    }
    setErrorMessage(null);
    triggerHaptic(15);
    const curSession = sessionRef.current;

    const res = reduceMatchSession(curSession, {
      type: 'EDIT_THROW',
      throwId,
      newPoints: points,
    });

    if (res.error) {
      setErrorMessage(res.error);
      triggerHaptic(50);
      return false;
    }

    // Committing an out-of-order past throw edit resets the redo queue (Option 1)
    setRedoStack([]);
    sessionRef.current = res.state;
    setSession(res.state);
    return true;
  };

  // Finalize Match Handler
  const handleFinalizeMatch = async () => {
    if (!matchWonData || isFinalizing) return;
    setIsFinalizing(true);
    try {
      if (tournament.id === 'adhoc') {
        const finalizedSession: MatchSessionState = {
          ...session,
          status: 'completed',
          winnerId: matchWonData.winnerId,
          player1LegsWon: matchWonData.p1Legs ?? session.player1LegsWon,
          player2LegsWon: matchWonData.p2Legs ?? session.player2LegsWon,
        };
        const existing = loadAdHocMatch(session.matchId);
        if (existing) {
          saveAdHocMatch(finalizedSession, existing.config);
        }
        setSession(finalizedSession);
        setMatchWonData(null);
        setLegWonData(null);

        if (onMatchFinalized) {
          onMatchFinalized();
        } else {
          startTransition(() => {
            router.replace(returnHref || '/play');
          });
        }
        return;
      }

      const res = await finalizeMatchScorerAction(
        session.matchId,
        matchWonData.winnerId,
        {
          player1LegsWon: matchWonData.p1Legs ?? session.player1LegsWon,
          player2LegsWon: matchWonData.p2Legs ?? session.player2LegsWon,
        }
      );
      if (res.error) {
        setErrorMessage(res.error);
        return;
      }

      const existing = loadAdHocMatch(session.matchId);
      if (existing) {
        saveAdHocMatch(
          {
            ...session,
            status: 'completed',
            winnerId: matchWonData.winnerId,
            player1LegsWon: matchWonData.p1Legs ?? session.player1LegsWon,
            player2LegsWon: matchWonData.p2Legs ?? session.player2LegsWon,
          },
          existing.config
        );
      }

      await deleteMatchSession(session.matchId);
      setMatchWonData(null);
      setLegWonData(null);

      if (onMatchFinalized) {
        onMatchFinalized();
      } else {
        startTransition(() => {
          const destination =
            returnHref ||
            (tournament.public_slug
              ? `/join/${tournament.public_slug}`
              : `/dashboard/tournaments/${tournament.id}`);
          router.replace(destination);
        });
      }
    } catch {
      setErrorMessage('Failed to finalize match.');
    } finally {
      setIsFinalizing(false);
    }
  };

  const scorerAuthToken = tournament.password
    ? createTournamentAuthToken(tournament.id, tournament.password)
    : undefined;

  // Reopen Match Handler
  const handleReopenMatch = async () => {
    if (isReopeningMatch || (session.status !== 'completed' && session.status !== 'walkover')) return;
    setIsReopeningMatch(true);
    setErrorMessage(null);
    triggerHaptic(20);

    try {
      if (tournament.id === 'adhoc') {
        const reopenedSession: MatchSessionState = {
          ...session,
          status: 'in_progress',
          winnerId: null,
          stationVersion: session.stationVersion + 1,
        };
        const existing = loadAdHocMatch(session.matchId);
        if (existing) {
          saveAdHocMatch(reopenedSession, existing.config);
        }
        setSession(reopenedSession);
        setMatchWonData(null);
        triggerHaptic(20);
        return;
      }

      const res = await reopenMatchScorerAction(session.matchId, scorerAuthToken);
      if (res.error) {
        setErrorMessage(res.error);
        triggerHaptic(50);
      } else {
        const existing = loadAdHocMatch(session.matchId);
        if (existing) {
          saveAdHocMatch(
            {
              ...session,
              status: 'in_progress',
              winnerId: null,
              stationVersion: session.stationVersion + 1,
            },
            existing.config
          );
        }
        setSession((prev) => ({
          ...prev,
          status: 'in_progress',
          winnerId: null,
          stationVersion: prev.stationVersion + 1,
        }));
        setMatchWonData(null);
        triggerHaptic(20);
      }
    } catch {
      setErrorMessage('Failed to reopen match.');
      triggerHaptic(50);
    } finally {
      setIsReopeningMatch(false);
    }
  };

  const [isResettingMatch, setIsResettingMatch] = useState(false);
  const [showResetDialog, setShowResetDialog] = useState(false);

  // Reset Match Handler
  const handleResetMatch = async () => {
    if (isResettingMatch) return;
    setIsResettingMatch(true);
    setErrorMessage(null);
    triggerHaptic(20);

    try {
      if (tournament.id === 'adhoc') {
        const startingScore = session.startingScore;
        const resetSession: MatchSessionState = {
          ...session,
          status: 'in_progress',
          winnerId: null,
          player1LegsWon: 0,
          player2LegsWon: 0,
          player1Score: startingScore,
          player2Score: startingScore,
          currentLeg: 1,
          throws: [],
          stationVersion: session.stationVersion + 1,
        };
        const existing = loadAdHocMatch(session.matchId);
        if (existing) {
          saveAdHocMatch(resetSession, existing.config);
        }
        setSession(resetSession);
        setMatchWonData(null);
        setLegWonData(null);
        setBustAlert(null);
        setDrawTiebreakerData(null);
        setInputScore('');
        setInputColumn('scored');
        setShowResetDialog(false);
        triggerHaptic(20);
        return;
      }

      const res = await resetMatchScorerAction(session.matchId, scorerAuthToken);
      if (res?.error) {
        setErrorMessage(res.error);
        triggerHaptic(50);
      } else {
        await deleteMatchSession(session.matchId);
        const startingScore = session.startingScore;
        const nextEpoch = res?.stationLeaseEpoch ?? (sessionRef.current.leaseEpoch + 1);
        sync.resetSyncedVersion(0);
        const existing = loadAdHocMatch(session.matchId);
        if (existing) {
          saveAdHocMatch(
            {
              ...session,
              status: 'in_progress',
              winnerId: null,
              player1LegsWon: 0,
              player2LegsWon: 0,
              player1Score: startingScore,
              player2Score: startingScore,
              currentLeg: 1,
              throws: [],
              stationVersion: 0,
              leaseEpoch: nextEpoch,
            },
            existing.config
          );
        }
        setSession((prev) => {
          const next: MatchSessionState = {
            ...prev,
            status: 'in_progress',
            winnerId: null,
            player1LegsWon: 0,
            player2LegsWon: 0,
            player1Score: startingScore,
            player2Score: startingScore,
            currentLeg: 1,
            throws: [],
            stationVersion: 0,
            leaseEpoch: nextEpoch,
          };
          sessionRef.current = next;
          return next;
        });
        setMatchWonData(null);
        setLegWonData(null);
        setBustAlert(null);
        setDrawTiebreakerData(null);
        setInputScore('');
        setInputColumn('scored');
        setShowResetDialog(false);
        triggerHaptic(20);
      }
    } catch {
      setErrorMessage('Failed to reset match.');
      triggerHaptic(50);
    } finally {
      setIsResettingMatch(false);
    }
  };

  const [isSettingStarter, setIsSettingStarter] = useState(false);

  // Starter Selection Handler (0ms instant local transition)
  const handleSetStarter = async (starterPlayerId: string) => {
    const cur = sessionRef.current;
    if (isSettingStarter || cur.throws.length > 0) return;
    if (isViewerMode) {
      setShowTakeOverDialog(true);
      return;
    }
    setIsSettingStarter(true);
    setErrorMessage(null);
    triggerHaptic(15);

    const res = reduceMatchSession(cur, {
      type: 'SET_STARTER',
      starterPlayerId,
    });

    if (res.error) {
      setErrorMessage(res.error);
      triggerHaptic(50);
    } else {
      sessionRef.current = res.state;
      setSession(res.state);
    }
    setIsSettingStarter(false);
  };

  const [isSwappingScores, setIsSwappingScores] = useState(false);

  // Swap Scores Handler (0ms instant execution)
  const handleSwapScores = async () => {
    if (isSwappingScores) return;
    if (isViewerMode) {
      setShowTakeOverDialog(true);
      return;
    }
    setIsSwappingScores(true);
    triggerHaptic(20);
    const cur = sessionRef.current;

    const res = reduceMatchSession(cur, {
      type: 'SWAP_SCORES',
    });

    if (res.error) {
      setErrorMessage(res.error);
      triggerHaptic(50);
    } else {
      sessionRef.current = res.state;
      setSession(res.state);
    }
    setIsSwappingScores(false);
  };

  const [isResolvingTiebreaker, setIsResolvingTiebreaker] = useState(false);

  // Leg Draw Tiebreaker Resolution Handler (0ms instant execution)
  const handleResolveDraw = async (winnerPlayerId: string) => {
    if (isResolvingTiebreaker) return;
    if (isViewerMode) {
      setShowTakeOverDialog(true);
      return;
    }
    setIsResolvingTiebreaker(true);
    triggerHaptic(30);
    const cur = sessionRef.current;

    const winner = winnerPlayerId === player1?.id ? player1 : player2;
    const res = reduceMatchSession(cur, {
      type: 'RESOLVE_DRAW',
      winnerPlayerId,
    });

    if (res.error) {
      setErrorMessage(res.error);
      triggerHaptic(50);
    } else {
      sessionRef.current = res.state;
      setSession(res.state);
      setDrawTiebreakerData(null);
      if (res.event?.kind === 'match_won') {
        triggerHaptic(60);
        setMatchWonData({
          winnerName: winner?.nickname || 'Champion',
          winnerId: winnerPlayerId,
          p1Legs: res.state.player1LegsWon,
          p2Legs: res.state.player2LegsWon,
        });
      } else {
        triggerHaptic(30);
        setLegWonData({
          winnerName: winner?.nickname || 'Player',
          legNumber: cur.currentLeg,
          checkoutScore: drawTiebreakerData?.tiedScore ?? 0,
        });
      }
    }
    setIsResolvingTiebreaker(false);
  };

  const setDartsAtDouble = useCallback(
    (dartsAtDouble: number, throwId?: string, dartsThrown?: number) => {
      setSession((prev) => {
        const res = reduceMatchSession(prev, {
          type: 'SET_DARTS_AT_DOUBLE',
          throwId,
          dartsAtDouble,
          dartsThrown,
        });
        sessionRef.current = res.state;
        return res.state;
      });
    },
    []
  );

  return {
    match,
    throws,
    legsToWin,
    inputScore,
    isSubmitting,
    isUndoing,
    isFinalizing,
    isStartingMatch,
    isReopeningMatch,
    isOffline: sync.isOffline,
    isLanConnected: sync.isLanConnected,
    lanRttMs: sync.lanRttMs,
    errorMessage,
    offlineQueueCount: sync.hasPendingSync ? 1 : 0,
    isSyncingQueue: sync.isSyncing,
    syncOfflineQueue: sync.triggerImmediateSync,
    isResettingMatch,
    showResetDialog,
    setShowResetDialog,
    handleResetMatch,
    bustAlert,
    legWonData,
    setLegWonData,
    matchWonData,
    doublePromptData,
    setDoublePromptData,
    askDartsAtDouble,
    setAskDartsAtDouble,
    showHistory,
    setShowHistory,
    showStats,
    setShowStats,
    p1Stats,
    p2Stats,
    isDoubles,
    doublesTurn,
    activeThrowerName,
    activeThrowerSlot,
    p1AStats: matchStats.player1A,
    p1BStats: matchStats.player1B,
    p2AStats: matchStats.player2A,
    p2BStats: matchStats.player2B,
    activePlayerId,
    isP1Active,
    activePlayer,
    activeScore,
    inputColumn,
    parsedExpression,
    previewCalculation,
    enteredNum,
    p1Checkout,
    p2Checkout,
    handleDigitPress,
    handleClear,
    handleBackspace,
    handleQuickScore,
    handleSelectInputColumn,
    handleToggleInputColumn,
    handleSubmitScore,
    handleManualBust,
    handleUndo,
    handleRedo,
    canRedo: redoStack.length > 0,
    handleEditThrow,
    handleStartMatch,
    handleFinalizeMatch,
    handleReopenMatch,
    maxTurnsPerLeg,
    currentRoundNumber,
    showStarterResolver,
    isSettingStarter,
    canChangeStarter: session.throws.length === 0 && session.status !== 'completed' && session.status !== 'walkover',
    handleSetStarter,
    handleSwapScores,
    drawTiebreakerData,
    isResolvingTiebreaker,
    handleResolveDraw,
    isViewerMode,
    isBotTurn,
    activeStationName: session.activeStationName ?? null,
    showTakeOverDialog,
    setShowTakeOverDialog,
    isTakingOver,
    handleTakeOverScoring,
    isCricket,
    cricketLegState,
    cricketP1Mpr,
    cricketP2Mpr,
    handleSubmitCricketTurn,
    setDartsAtDouble,
  };
}
