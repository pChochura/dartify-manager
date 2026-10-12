'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Database } from '@/types/database';
import { createClient } from '@/lib/supabase/client';
import { QRCodeSVG } from 'qrcode.react';
import { useTranslations } from 'next-intl';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { 
  Tv, 
  Maximize2, 
  Minimize2, 
  Play, 
  Pause, 
  Target, 
  Clock, 
  Crown, 
  QrCode, 
  Trophy
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createDefaultTournamentPhases, parseTournamentPhases } from '@/domain/tournament/phases';

type TournamentRow = Database['public']['Tables']['tournaments']['Row'];
type PlayerRow = Database['public']['Tables']['players']['Row'];
type BoardRow = Database['public']['Tables']['boards']['Row'];
type MatchRow = Database['public']['Tables']['matches']['Row'];
type AdRow = Database['public']['Tables']['ads']['Row'];

interface TVScoreboardClientProps {
  tournament: TournamentRow;
  initialPlayers: PlayerRow[];
  initialBoards: BoardRow[];
  initialMatches: MatchRow[];
  initialAds: AdRow[];
}

type TVViewMode = 'split' | 'boards' | 'bracket' | 'queue';

// =========================================================================
// AUTO-FIT SCALING CONTAINER (Content is auto-scaled to fit viewport, never cut off)
// =========================================================================
function AutoFitContainer({
  children,
  className = '',
  minimumScale = 0.65,
}: {
  children: React.ReactNode;
  className?: string;
  minimumScale?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleResize = () => {
      const container = containerRef.current;
      const content = contentRef.current;
      if (!container || !content) return;

      // Temporarily remove transform to measure actual unscaled dimensions
      content.style.transform = 'none';
      content.style.width = '100%';

      const availableW = container.clientWidth;
      const availableH = container.clientHeight;
      const contentW = content.scrollWidth;
      const contentH = content.scrollHeight;

      if (availableW > 60 && availableH > 60 && (contentH > availableH || contentW > availableW)) {
        const scaleW = availableW / contentW;
        const scaleH = availableH / contentH;
        // Scale to fit both dimensions
        const fitScale = Math.min(1, scaleW, scaleH);
        const clampedScale = Math.max(minimumScale, fitScale);

        content.style.transform = `scale(${clampedScale})`;
        content.style.transformOrigin = 'top center';
        if (clampedScale < 1) {
          content.style.width = `${100 / clampedScale}%`;
        }
      } else {
        content.style.transform = 'none';
        content.style.width = '100%';
      }
    };

    handleResize();
    const ro = new ResizeObserver(handleResize);
    if (containerRef.current) ro.observe(containerRef.current);
    if (contentRef.current) ro.observe(contentRef.current);
    window.addEventListener('resize', handleResize);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, [minimumScale]);

  return (
    <div
      ref={containerRef}
      className={`w-full h-full flex-1 min-h-0 overflow-y-auto overflow-x-hidden stylized-scrollbar flex flex-col items-center ${className}`}
    >
      <div
        ref={contentRef}
        className="w-full flex flex-col items-center transition-transform duration-150"
      >
        {children}
      </div>
    </div>
  );
}

// =========================================================================
// REUSABLE HIGH-LEGIBILITY BROADCAST BOARD CARD
// =========================================================================
interface TVBoardCardProps {
  board: BoardRow;
  match?: MatchRow;
  p1?: PlayerRow | null;
  p2?: PlayerRow | null;
  roundTitle?: string;
  variant?: 'compact' | 'large';
  t: (key: string, values?: Record<string, string | number>) => string;
}

function TVBoardCard({
  board,
  match,
  p1,
  p2,
  roundTitle,
  variant = 'compact',
  t,
}: TVBoardCardProps) {
  const isCalling = (board.status === 'calling' || match?.status === 'calling') && Boolean(match);
  const isInProgress = (board.status === 'active' || match?.status === 'in_progress') && Boolean(match);
  const isActive = isCalling || isInProgress;
  const p1Legs = match?.player1_legs_won ?? 0;
  const p2Legs = match?.player2_legs_won ?? 0;
  const isP1Leading = isInProgress && p1Legs > p2Legs;
  const isP2Leading = isInProgress && p2Legs > p1Legs;
  const isLarge = variant === 'large';

  return (
    <div
      className={`rounded-2xl border transition-all flex flex-col justify-between shadow-lg ${
        isCalling
          ? 'bg-slate-900/95 border-amber-500/50 ring-1 ring-amber-500/20 shadow-amber-950/20'
          : isActive
          ? 'bg-slate-900/95 border-slate-700/80 ring-1 ring-white/10 shadow-black/50'
          : 'bg-slate-950/60 border-slate-800/80'
      } ${isLarge ? 'p-3.5 sm:p-4' : 'p-3 sm:p-3.5'}`}
    >
      {/* Board Card Header - Clean, unified, non-wrapping layout */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-800/80 gap-2 shrink-0">
        {/* Unified Board Badge with live pulsing dot */}
        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`px-2.5 py-0.5 rounded-lg font-black tracking-tight whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              isCalling
                ? 'bg-amber-500/20 border border-amber-500/50 text-amber-300'
                : isActive
                ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
                : 'bg-slate-800/60 border border-slate-700/60 text-slate-400'
            } ${isLarge ? 'text-xs sm:text-sm' : 'text-xs'}`}
          >
            {t('board', { number: board.board_number })}
            {isCalling ? (
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
            ) : isActive ? (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            ) : null}
          </span>
        </div>

        {/* Round Badge or Calling or Waiting status on the right */}
        {isCalling ? (
          <span
            className={`font-black uppercase tracking-wider text-amber-300 bg-amber-500/20 border border-amber-500/40 rounded-md px-2 py-0.5 shrink-0 whitespace-nowrap animate-pulse ${
              isLarge ? 'text-[11px] sm:text-xs' : 'text-[10px]'
            }`}
          >
            {t('callingBadge')}
          </span>
        ) : isActive && roundTitle ? (
          <span
            className={`font-black uppercase tracking-wider text-slate-300 bg-slate-800/90 border border-slate-700/70 rounded-md px-2 py-0.5 shrink-0 whitespace-nowrap ${
              isLarge ? 'text-[11px] sm:text-xs' : 'text-[10px]'
            }`}
          >
            {roundTitle}
          </span>
        ) : !isActive ? (
          <span className="text-[11px] font-semibold text-slate-500 shrink-0 whitespace-nowrap">
            {t('boardWaiting')}
          </span>
        ) : null}
      </div>

      {/* Card Content */}
      {isActive && match ? (
        <div className="flex flex-col gap-1.5 my-2">
          {/* Player 1 Row */}
          <div
            className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 border transition-all ${
              isP1Leading
                ? 'bg-slate-800/90 border-slate-700/90 shadow-sm'
                : 'bg-slate-950/70 border-slate-800/80'
            }`}
          >
            <span
              className={`font-black text-white truncate max-w-[78%] ${
                isLarge ? 'text-base sm:text-lg' : 'text-sm sm:text-base'
              }`}
              title={p1?.nickname}
            >
              {p1?.nickname || '—'}
            </span>

            <div className="w-9 h-8 sm:w-10 sm:h-9 rounded-lg bg-slate-950 border border-slate-800/90 flex items-center justify-center shrink-0">
              <span
                className={`font-mono font-black text-emerald-400 ${
                  isLarge ? 'text-lg sm:text-xl' : 'text-base sm:text-lg'
                }`}
              >
                {p1Legs}
              </span>
            </div>
          </div>

          {/* Player 2 Row */}
          <div
            className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 border transition-all ${
              isP2Leading
                ? 'bg-slate-800/90 border-slate-700/90 shadow-sm'
                : 'bg-slate-950/70 border-slate-800/80'
            }`}
          >
            <span
              className={`font-black text-white truncate max-w-[78%] ${
                isLarge ? 'text-base sm:text-lg' : 'text-sm sm:text-base'
              }`}
              title={p2?.nickname}
            >
              {p2?.nickname || '—'}
            </span>

            <div className="w-9 h-8 sm:w-10 sm:h-9 rounded-lg bg-slate-950 border border-slate-800/90 flex items-center justify-center shrink-0">
              <span
                className={`font-mono font-black text-emerald-400 ${
                  isLarge ? 'text-lg sm:text-xl' : 'text-base sm:text-lg'
                }`}
              >
                {p2Legs}
              </span>
            </div>
          </div>
        </div>
      ) : (
        /* Idle Board Placeholder */
        <div className="flex items-center justify-center text-center gap-2 py-3.5 text-slate-500">
          <Target className="w-4 h-4 text-slate-700 shrink-0" />
          <span className="font-semibold text-xs text-slate-500">
            {t('boardWaiting')}
          </span>
        </div>
      )}
    </div>
  );
}

export function TVScoreboardClient({
  tournament: initialTournament,
  initialPlayers,
  initialBoards,
  initialMatches,
  initialAds,
}: TVScoreboardClientProps) {
  const t = useTranslations('TV');
  const tBracket = useTranslations('Tournament.bracket');

  // Live state
  const [tournament, setTournament] = useState<TournamentRow>(initialTournament);
  const [players, setPlayers] = useState<PlayerRow[]>(initialPlayers);
  const [boards, setBoards] = useState<BoardRow[]>(initialBoards);
  const [matches, setMatches] = useState<MatchRow[]>(initialMatches);
  const [ads, setAds] = useState<AdRow[]>(initialAds);
  const [isOffline, setIsOffline] = useState<boolean>(false);

  // TV presentation state
  const [viewMode, setViewMode] = useState<TVViewMode>('split');
  const [autoRotate, setAutoRotate] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentTime, setCurrentTime] = useState('');
  const [currentAdIndex, setCurrentAdIndex] = useState(0);
  const [origin, setOrigin] = useState('');
  const [celebration, setCelebration] = useState<{
    title: string;
    subtitle: string;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  // Offline resilience & session storage hydration
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Check initial online status
    if (!navigator.onLine) {
      setIsOffline(true);
    }

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Hydrate from cached snapshot if current matches are empty
    try {
      const cached = sessionStorage.getItem(`dartify_tv_snapshot_${initialTournament.id}`);
      if (cached && initialMatches.length === 0) {
        const parsed = JSON.parse(cached);
        if (parsed.tournament) setTournament(parsed.tournament);
        if (parsed.players?.length) setPlayers(parsed.players);
        if (parsed.boards?.length) setBoards(parsed.boards);
        if (parsed.matches?.length) setMatches(parsed.matches);
        if (parsed.ads?.length) setAds(parsed.ads);
      }
    } catch {
      // Ignore sessionStorage read errors
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [initialTournament.id, initialMatches.length]);

  // Persist latest state snapshot to sessionStorage for offline recovery
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const snapshot = {
        tournament,
        players,
        boards,
        matches,
        ads,
        savedAt: Date.now(),
      };
      sessionStorage.setItem(`dartify_tv_snapshot_${tournament.id}`, JSON.stringify(snapshot));
    } catch {
      // Ignore sessionStorage quota errors
    }
  }, [tournament, players, boards, matches, ads]);

  // Initialize origin and clock
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
    }

    const updateClock = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );
    };
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  // Fullscreen change listener
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Real-time Supabase subscriptions
  useEffect(() => {
    const supabase = createClient();
    const channelId = `tv_stream_${tournament.id}_${Date.now()}`;

    const channel = supabase
      .channel(channelId)
      // Matches
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'matches', filter: `tournament_id=eq.${tournament.id}` },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as MatchRow;
            setMatches((prev) => [...prev.filter((m) => m.id !== row.id), row]);
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as MatchRow;
            setMatches((prev) => {
              const old = prev.find((m) => m.id === updated.id);
              if (
                old &&
                old.status !== 'completed' &&
                old.status !== 'walkover' &&
                (updated.status === 'completed' || updated.status === 'walkover')
              ) {
                const winPlayer = players.find((p) => p.id === updated.winner_id);
                setCelebration({
                  title: winPlayer ? winPlayer.nickname : t('tournamentFinished'),
                  subtitle: t('match', { order: updated.match_order }),
                });
                setTimeout(() => setCelebration(null), 6000);
              }
              return prev.map((m) => (m.id === updated.id ? updated : m));
            });
          } else if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as { id: string };
            setMatches((prev) => prev.filter((m) => m.id !== oldRow.id));
          }
        }
      )
      // Boards
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'boards', filter: `tournament_id=eq.${tournament.id}` },
        (payload) => {
          if (payload.eventType === 'UPDATE') {
            const updated = payload.new as BoardRow;
            setBoards((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
          } else if (payload.eventType === 'INSERT') {
            const row = payload.new as BoardRow;
            setBoards((prev) => {
              if (prev.some((b) => b.id === row.id)) return prev;
              return [...prev, row].sort((a, b) => a.board_number - b.board_number);
            });
          } else if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as { id: string };
            setBoards((prev) => prev.filter((b) => b.id !== oldRow.id));
          }
        }
      )
      // Players
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'players', filter: `tournament_id=eq.${tournament.id}` },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as PlayerRow;
            setPlayers((prev) => [...prev.filter((p) => p.id !== row.id), row]);
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as PlayerRow;
            setPlayers((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
          } else if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as { id: string };
            setPlayers((prev) => prev.filter((p) => p.id !== oldRow.id));
          }
        }
      )
      // Tournament status
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'tournaments', filter: `id=eq.${tournament.id}` },
        (payload) => {
          const updated = payload.new as TournamentRow;
          setTournament(updated);
        }
      )
      // Ads
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'ads' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as AdRow;
            if (row.is_active && (!row.tournament_id || row.tournament_id === tournament.id)) {
              setAds((prev) => [...prev.filter((a) => a.id !== row.id), row]);
            }
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as AdRow;
            if (updated.is_active && (!updated.tournament_id || updated.tournament_id === tournament.id)) {
              setAds((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
            } else {
              setAds((prev) => prev.filter((a) => a.id !== updated.id));
            }
          } else if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as { id: string };
            setAds((prev) => prev.filter((a) => a.id !== oldRow.id));
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setIsOffline(false);
        } else if (status === 'TIMED_OUT' || status === 'CHANNEL_ERROR' || status === 'CLOSED') {
          setIsOffline(true);
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tournament.id, players, t]);

  // Auto-rotate views timer (every 22 seconds)
  useEffect(() => {
    if (!autoRotate || tournament.status !== 'in_progress') return;

    const rotationSequence: TVViewMode[] = ['split', 'boards', 'bracket'];
    const timer = setInterval(() => {
      setViewMode((curr) => {
        const nextIdx = (rotationSequence.indexOf(curr) + 1) % rotationSequence.length;
        return rotationSequence[nextIdx];
      });
    }, 22000);

    return () => clearInterval(timer);
  }, [autoRotate, tournament.status]);

  // Ads rotator timer (cycles every 12 seconds)
  useEffect(() => {
    if (!ads || ads.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentAdIndex((prev) => (prev + 1) % ads.length);
    }, 12000);
    return () => clearInterval(interval);
  }, [ads]);

  // Keyboard controls ('F' for fullscreen, 'Space' for auto-rotate pause/play)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      } else if (e.key === ' ') {
        e.preventDefault();
        setAutoRotate((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await (containerRef.current || document.documentElement).requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen rejection
    }
  };

  // Maps and Helpers
  const playerMap = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const boardMap = useMemo(() => new Map(boards.map((b) => [b.id, b])), [boards]);

  const tournamentPhases = useMemo(() => {
    const stored = parseTournamentPhases(tournament.phases);
    return stored.length
      ? stored
      : createDefaultTournamentPhases('single_elimination', tournament.max_players);
  }, [tournament.phases, tournament.max_players]);
  const finalPhaseIndex = Math.max(0, ...matches.map((match) => match.phase_index ?? 0));
  const finalPhaseMatches = matches.filter((match) => (match.phase_index ?? 0) === finalPhaseIndex);
  const finalPhaseMaxRound = Math.max(1, ...finalPhaseMatches.map((match) => match.round));

  const matchesByRound = useMemo(() => {
    const phaseIndexes = Array.from(new Set(matches.map((match) => match.phase_index ?? 0))).sort((a, b) => a - b);
    return phaseIndexes.flatMap((phaseIndex) => {
      const phaseMatches = matches.filter((match) => (match.phase_index ?? 0) === phaseIndex);
      const rounds = Array.from(new Set(phaseMatches.map((match) => match.round))).sort((a, b) => a - b);
      return rounds.map((round) => ({
        phaseIndex,
        round,
        phase: tournamentPhases[phaseIndex],
        matches: phaseMatches.filter((match) => match.round === round).sort((a, b) => a.match_order - b.match_order),
      }));
    });
  }, [matches, tournamentPhases]);

  const visibleBracketRounds = useMemo(() => {
    const firstUpcomingRound = matchesByRound.findIndex(({ matches: roundMatches }) =>
      roundMatches.some(
        (match) => !['completed', 'walkover', 'bye', 'cancelled'].includes(match.status)
      )
    );

    return firstUpcomingRound === -1 ? [] : matchesByRound.slice(firstUpcomingRound);
  }, [matchesByRound]);

  // Maximum matches in any round (for bracket vertical auto-scale)
  const maxMatchesCount = useMemo(
    () => Math.max(...visibleBracketRounds.map(({ matches: roundMatches }) => roundMatches.length), 1),
    [visibleBracketRounds]
  );

  // Queued matches (pending matches with both players ready, waiting for a board)
  const queuedMatches = useMemo(
    () =>
      matches.filter(
        (m) =>
          m.status === 'pending' &&
          m.player1_id !== null &&
          m.player2_id !== null &&
          !m.board_id
      ),
    [matches]
  );

  // Active boards count
  const activeBoardsCount = useMemo(
    () =>
      boards.filter(
        (b) =>
          (b.status === 'active' || b.status === 'calling') &&
          matches.some((m) => m.board_id === b.id && (m.status === 'in_progress' || m.status === 'calling'))
      ).length,
    [boards, matches]
  );

  // Champion
  const finalPhase = tournamentPhases[finalPhaseIndex];
  const resetMatch = finalPhaseMatches.find((match) => match.round === finalPhaseMaxRound && match.status === 'completed');
  const grandFinalMatch = finalPhaseMatches.find((match) => match.round === finalPhaseMaxRound - 1);
  const finalMatch = finalPhase?.format === 'double_elimination'
    ? resetMatch || grandFinalMatch
    : finalPhaseMatches.find((match) => match.round === finalPhaseMaxRound && match.match_order === 1);
  const championPlayer =
    finalMatch && finalMatch.winner_id ? playerMap.get(finalMatch.winner_id) : null;

  const joinUrl = origin ? `${origin}/join/${tournament.public_slug}` : `/join/${tournament.public_slug}`;

  // Robust round title localization (Finał, Półfinały, Ćwierćfinały, I Runda, etc.)
  const getRoundTitle = (round: number, phaseIndex = finalPhaseIndex) => {
    const phase = tournamentPhases[phaseIndex];
    const total = Math.max(1, ...matches
      .filter((match) => (match.phase_index ?? 0) === phaseIndex)
      .map((match) => match.round));
    if (phase?.format === 'groups' || phase?.format === 'round_robin') {
      return tBracket('round', { round });
    }
    if (phase?.format === 'double_elimination' && round === total - 1) return tBracket('final');
    if (phase?.format === 'double_elimination' && round === total) return tBracket('resetFinal');
    if (round === total) return tBracket('final');
    if (round === total - 1) return tBracket('semifinals');
    if (round === total - 2) return tBracket('quarterfinals');
    if (round === 1) return tBracket('round1');
    return tBracket('round', { round });
  };

  // Bracket dynamic font & padding scaling based on number of matches in round
  const bracketCardPadding =
    maxMatchesCount <= 2
      ? 'p-2.5 sm:p-3'
      : maxMatchesCount <= 4
      ? 'p-2 sm:p-2.5'
      : maxMatchesCount <= 8
      ? 'p-1.5 sm:p-2'
      : 'p-1 sm:p-1.5';

  const bracketNameFontSize =
    maxMatchesCount <= 2
      ? 'text-sm sm:text-base font-black'
      : maxMatchesCount <= 4
      ? 'text-xs sm:text-sm font-black'
      : maxMatchesCount <= 8
      ? 'text-xs font-bold'
      : 'text-[10px] sm:text-xs font-bold';

  const bracketScoreFontSize =
    maxMatchesCount <= 2
      ? 'text-base sm:text-lg font-black'
      : maxMatchesCount <= 4
      ? 'text-sm font-black'
      : maxMatchesCount <= 8
      ? 'text-sm font-black'
      : 'text-[11px] sm:text-xs font-black';

  return (
    <div
      ref={containerRef}
      className="h-screen max-h-screen overflow-hidden bg-[#07090e] text-slate-100 flex flex-col justify-between select-none font-sans"
    >
      {/* =========================================================================
          TOP TV HEADER BAR (Broadcast grade, high-contrast, compact)
      ========================================================================= */}
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md px-6 py-2.5 flex items-center justify-between gap-4 shrink-0 z-30">
        {/* Left: Brand & Tournament Name */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 rounded-xl bg-primary/20 border border-primary/40 flex items-center justify-center text-primary shadow-sm shadow-primary/20">
              <Tv className="w-4 h-4 text-sky-400" />
            </div>
            <span className="text-xs font-black tracking-widest text-primary uppercase">
              DARTIFY TV
            </span>
          </div>

          <div className="h-5 w-px bg-slate-800 hidden sm:block shrink-0" />

          {/* Tournament Title */}
          <h1 className="text-base sm:text-lg font-extrabold tracking-tight truncate max-w-sm sm:max-w-md lg:max-w-xl text-white">
            {tournament.name}
          </h1>
        </div>

        {/* Center: View Switcher Tabs (when in progress) */}
        {tournament.status === 'in_progress' && (
          <div className="hidden md:flex items-center gap-1 bg-slate-900/90 border border-slate-800 p-1 rounded-2xl shadow-inner shrink-0">
            {(['split', 'boards', 'bracket', 'queue'] as TVViewMode[]).map((mode) => (
              <button
                key={mode}
                onClick={() => {
                  setViewMode(mode);
                  setAutoRotate(false);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-black tracking-wide uppercase transition-all ${
                  viewMode === mode
                    ? 'bg-primary text-white shadow-md shadow-primary/30'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
                }`}
              >
                {t(`views.${mode}`)}
              </button>
            ))}
          </div>
        )}

        {/* Right: Auto-rotate, Clock & Fullscreen */}
        <div className="flex items-center gap-2.5 shrink-0">
          {tournament.status === 'in_progress' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAutoRotate(!autoRotate)}
              title={t('autoRotate')}
              className={`h-8 rounded-xl text-xs gap-1.5 px-2.5 border-slate-800 ${
                autoRotate
                  ? 'bg-primary/10 border-primary/40 text-primary'
                  : 'bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              {autoRotate ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
              <span className="hidden lg:inline text-xs font-bold">
                {t('autoRotate')}
              </span>
            </Button>
          )}

          {/* Offline Resiliency Status Indicator */}
          {isOffline && (
            <div
              className="flex items-center gap-1.5 bg-amber-500/15 border border-amber-500/40 px-2.5 py-1 rounded-xl text-amber-300 text-xs font-black shadow-inner animate-pulse"
              title="Praca w trybie lokalnego bufora (Offline Resilient)"
            >
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              <span className="hidden sm:inline">Offline Cache</span>
            </div>
          )}

          {/* Clock Display */}
          <div className="hidden sm:flex items-center gap-1.5 bg-slate-900/90 border border-slate-800 px-2.5 py-1 rounded-xl text-xs sm:text-sm font-mono font-black text-white shadow-inner">
            <Clock className="w-3.5 h-3.5 text-sky-400" />
            <span>{currentTime}</span>
          </div>

          <Button
            variant="outline"
            size="icon"
            onClick={toggleFullscreen}
            className="w-8 h-8 rounded-xl border-slate-800 bg-slate-900 text-slate-300 hover:text-white"
            title={isFullscreen ? t('exitFullscreen') : t('fullscreen')}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </Button>

          <LanguageSwitcher />
        </div>
      </header>

      {/* =========================================================================
          VICTORY CELEBRATION TOAST (On match settlement)
      ========================================================================= */}
      {celebration && (
        <div className="fixed top-16 right-6 z-50 animate-in fade-in slide-in-from-top-4 duration-300 pointer-events-none">
          <div className="p-4 rounded-2xl bg-slate-900/95 border border-amber-500/50 shadow-2xl backdrop-blur-xl flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-base font-black text-white">{celebration.title}</span>
              <span className="text-xs text-slate-400">{celebration.subtitle}</span>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MAIN TV CONTENT PRESENTATION AREA (Zero cutoff, Auto-Fit Scaling)
      ========================================================================= */}
      <main className="flex-1 min-h-0 p-3 sm:p-4 md:p-6 flex flex-col min-w-0 overflow-hidden">
        {/* ---------------------------------------------------------------------
            SCENARIO 1: TOURNAMENT IS OPEN (Waiting Lobby / Registration Phase)
        --------------------------------------------------------------------- */}
        {tournament.status === 'open' && (
          <AutoFitContainer key="open">
            <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center py-4">
              {/* Left 7 cols: Tournament Rules & Registered Players List */}
              <div className="lg:col-span-7 flex flex-col gap-5">
                <div className="flex flex-col gap-2.5">
                  <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-black uppercase tracking-widest self-start">
                    {t('tournamentOpen')}
                  </span>
                  <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight">
                    {tournament.name}
                  </h2>
                  <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
                    {t('tournamentOpenDesc')}
                  </p>
                </div>

                {/* Tournament Specs Summary */}
                <div className="flex flex-wrap items-center gap-3 text-sm text-slate-200 p-4 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-lg">
                  <span className="font-black text-white">{tournament.game_mode} Double Out</span>
                  <span className="text-slate-600 font-bold">•</span>
                  <span className="font-black text-white">{t('firstToLegs', { count: tournament.legs_to_win })}</span>
                  <span className="text-slate-600 font-bold">•</span>
                  <span className="font-black text-white">{t('boardsCount', { count: boards.length })}</span>
                </div>

                {/* Registered Players List */}
                <div className="flex flex-col gap-3">
                  <span className="text-sm font-extrabold text-white">
                    {t('registeredPlayers', { count: players.length, max: tournament.max_players })}
                  </span>

                  {players.length === 0 ? (
                    <div className="p-8 rounded-2xl border border-dashed border-slate-800 text-center text-slate-500 text-sm">
                      {t('noPlayersYet')}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[300px] overflow-hidden">
                      {players.slice(0, 15).map((player, idx) => (
                        <div
                          key={player.id}
                          className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center gap-2.5 shadow-sm"
                        >
                          <div className="w-6 h-6 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 font-mono font-black text-xs flex items-center justify-center shrink-0">
                            #{idx + 1}
                          </div>
                          <span className="font-extrabold text-sm truncate text-white">
                            {player.nickname}
                          </span>
                        </div>
                      ))}
                      {players.length > 15 && (
                        <div className="p-2.5 rounded-xl bg-slate-900/50 border border-dashed border-slate-800 flex items-center justify-center text-xs text-slate-400 font-bold">
                          +{players.length - 15}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Right 5 cols: Giant High-Contrast QR Code Card */}
              <div className="lg:col-span-5 flex flex-col items-center justify-center p-8 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-2xl text-center gap-4">
                <span className="text-xs font-black tracking-widest text-primary uppercase flex items-center gap-2">
                  <QrCode className="w-4 h-4" />
                  {t('scanToJoin')}
                </span>

                <div className="p-4 bg-white rounded-2xl shadow-xl flex items-center justify-center">
                  <QRCodeSVG value={joinUrl} size={200} level="M" />
                </div>

                <div className="flex flex-col gap-1 max-w-xs">
                  <span className="text-xs font-mono font-bold text-white break-all">
                    {joinUrl}
                  </span>
                </div>
              </div>
            </div>
          </AutoFitContainer>
        )}

        {/* ---------------------------------------------------------------------
            SCENARIO 2: TOURNAMENT IN PROGRESS (Live Boards, Bracket & Split View)
        --------------------------------------------------------------------- */}
        {tournament.status === 'in_progress' && (
          <div className="w-full h-full flex-1 min-h-0 flex flex-col min-w-0 overflow-hidden">
            {/* VIEW MODE: BOARDS FOCUS */}
            {viewMode === 'boards' && (
              <AutoFitContainer key="boards">
                <div className="flex flex-col gap-3.5 w-full max-w-7xl mx-auto py-1">
                  <div className="flex items-center justify-between shrink-0">
                    <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-3">
                      {t('boardsTitle')}
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-800/80 border border-slate-700/60 text-xs font-bold text-slate-300">
                        {t('activeBoards', { active: activeBoardsCount, total: boards.length })}
                      </span>
                    </h2>
                  </div>

                  {/* Boards Responsive Grid - 4 columns for 8 boards (2 rows max, zero overlap!) */}
                  <div
                    className={`grid gap-3.5 sm:gap-4 w-full ${
                      boards.length <= 2
                        ? 'grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto'
                        : boards.length <= 4
                        ? 'grid-cols-1 sm:grid-cols-2 max-w-5xl mx-auto'
                        : boards.length <= 6
                        ? 'grid-cols-2 lg:grid-cols-3 max-w-6xl mx-auto'
                        : boards.length <= 8
                        ? 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4 w-full'
                        : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 w-full'
                    }`}
                  >
                    {boards.map((board) => {
                      const match = matches.find((m) => m.board_id === board.id);
                      const p1 = match?.player1_id ? playerMap.get(match.player1_id) : null;
                      const p2 = match?.player2_id ? playerMap.get(match.player2_id) : null;

                      return (
                        <TVBoardCard
                          key={board.id}
                          board={board}
                          match={match}
                          p1={p1}
                          p2={p2}
                          roundTitle={match ? getRoundTitle(match.round, match.phase_index ?? 0) : undefined}
                          variant="large"
                          t={t}
                        />
                      );
                    })}
                  </div>
                </div>
              </AutoFitContainer>
            )}

            {/* VIEW MODE: BRACKET FOCUS (Full bracket auto-fit, zero cutoff) */}
            {viewMode === 'bracket' && (
              <AutoFitContainer key="bracket" minimumScale={0}>
                <div className="w-full flex flex-col justify-between py-1">
                  {/* Compact Section Header */}
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800/80 shrink-0 w-full">
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-base sm:text-lg font-black text-white uppercase tracking-wider">
                        {t('views.bracket')}
                      </h2>
                      <span className="text-xs font-bold text-slate-400 hidden sm:inline">
                        • {tournament.name}
                      </span>
                    </div>

                    {championPlayer && (
                      <div className="flex items-center gap-1.5 px-3 py-0.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-black">
                        <Crown className="w-3.5 h-3.5" />
                        <span>{t('champion')}: {championPlayer.nickname}</span>
                      </div>
                    )}
                  </div>

                  {/* All Rounds Columns */}
                  <div className="w-full flex items-stretch justify-between gap-2.5 sm:gap-3 md:gap-4">
                    {visibleBracketRounds.map(({ phaseIndex, round: currentRound, phase, matches: roundMatches }) => {
                      const roundTitle = getRoundTitle(currentRound, phaseIndex);

                      return (
                        <div key={`${phaseIndex}-${currentRound}`} className="flex min-w-0 flex-1 flex-col">
                          {/* Round Header */}
                          <div className="mb-2 flex shrink-0 items-center justify-between gap-1.5 rounded-xl border border-slate-800/90 bg-slate-900/90 px-2 py-1.5">
                            <span className="truncate text-[10px] font-extrabold uppercase tracking-wider text-slate-200 sm:text-xs">
                              {phase ? `${phase.name} · ` : ''}{roundTitle}
                            </span>
                            <span className="shrink-0 rounded-md border border-slate-700/70 px-1.5 py-0.5 font-mono text-[9px] font-bold text-slate-400">
                              {roundMatches.length}
                            </span>
                          </div>

                          {/* Matches Column */}
                          <div className="flex flex-1 flex-col justify-around gap-1.5">
                            {roundMatches.map((match) => {
                              const p1 = match.player1_id ? playerMap.get(match.player1_id) : null;
                              const p2 = match.player2_id ? playerMap.get(match.player2_id) : null;
                              const isBye = match.status === 'bye';
                              const isCompleted = match.status === 'completed' || match.status === 'walkover';
                              const isP1Winner = Boolean(match.winner_id && match.winner_id === match.player1_id);
                              const isP2Winner = Boolean(match.winner_id && match.winner_id === match.player2_id);
                              const board = match.board_id ? boardMap.get(match.board_id) : null;
                              const isCalling = match.status === 'calling';
                              const isLive = match.status === 'in_progress';
                              const hasStarted = isLive || isCalling || match.status === 'completed' || match.status === 'walkover';

                              const p1Name = p1 ? p1.nickname : match.status === 'bye' ? tBracket('bye') : tBracket('tbd');
                              const p2Name = isBye ? tBracket('bye') : p2 ? p2.nickname : tBracket('tbd');
                              const statusLabel = isCalling
                                ? t('callingBadge')
                                : isLive
                                ? tBracket('matchStatus.in_progress')
                                : isCompleted
                                ? tBracket('matchStatus.completed')
                                : isBye
                                ? tBracket('matchStatus.bye')
                                : match.status === 'cancelled'
                                ? tBracket('matchStatus.cancelled')
                                : tBracket('matchStatus.pending');

                              return (
                                <div
                                  key={match.id}
                                  className={`relative flex flex-col justify-center overflow-hidden rounded-xl border shadow-sm ${
                                    isCalling
                                      ? 'border-amber-500/60 bg-amber-500/[0.08] ring-1 ring-amber-500/30'
                                      : isLive
                                      ? 'border-emerald-500/50 bg-emerald-500/[0.04]'
                                      : isCompleted
                                      ? 'border-slate-700/80 bg-slate-900/60'
                                      : isBye
                                      ? 'border-slate-800/60 bg-slate-900/30 opacity-80'
                                      : 'border-slate-800/80 bg-slate-900/40'
                                  } ${bracketCardPadding}`}
                                >
                                  {/* Match label, live board, and state */}
                                  <div className="mb-1 flex min-w-0 items-center justify-between gap-1.5 border-b border-slate-800/60 pb-1 text-[10px] font-bold leading-tight">
                                    <span className="truncate text-slate-400">
                                      {t('match', { order: match.match_order })}
                                      {match.group_number ? ` · ${tBracket('groupNumber', { number: match.group_number })}` : ''}
                                    </span>
                                    <div className="flex shrink-0 items-center gap-1">
                                      {board ? (
                                        <span className={`rounded-md border px-1 py-0.5 text-[9px] font-bold ${
                                          isCalling
                                            ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                                            : isLive
                                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                                            : 'border-slate-700/60 bg-slate-800/60 text-slate-300'
                                        }`}>
                                          {t('board', { number: board.board_number })}
                                        </span>
                                      ) : null}
                                      <span className={`rounded-md border px-1 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                                        isCalling
                                          ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                                          : isLive || isCompleted
                                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                                          : 'border-slate-700/60 bg-slate-800/60 text-slate-400'
                                      }`}>
                                        {statusLabel}
                                      </span>
                                    </div>
                                  </div>

                                  {/* Player rows use the same inset treatment as the organizer bracket. */}
                                  {[
                                    { player: p1, name: p1Name, score: match.player1_legs_won, winner: isP1Winner },
                                    { player: p2, name: p2Name, score: match.player2_legs_won, winner: isP2Winner },
                                  ].map((entry, playerIndex) => (
                                    <div
                                      key={playerIndex}
                                      className={`flex min-w-0 items-center justify-between gap-1.5 rounded-lg border px-2 py-1 transition-colors ${
                                        entry.winner
                                          ? 'border-primary/30 bg-primary/10 font-bold text-white'
                                          : isBye && playerIndex === 1
                                          ? 'border-slate-800/30 bg-slate-950/25 italic text-slate-500'
                                          : 'border-slate-800/40 bg-slate-950/40 text-slate-200'
                                      } ${playerIndex === 1 ? 'mt-1' : ''}`}
                                    >
                                      <div className="flex min-w-0 items-center gap-1.5">
                                        {entry.player?.seed_number ? (
                                          <span className="shrink-0 font-mono text-[9px] text-slate-500">
                                            #{entry.player.seed_number}
                                          </span>
                                        ) : null}
                                        <span className={`min-w-0 truncate ${bracketNameFontSize}`} title={entry.name}>
                                          {entry.name}
                                        </span>
                                      </div>
                                      <div className="flex shrink-0 items-center gap-1 font-mono">
                                        {hasStarted ? (
                                          <span className={`${bracketScoreFontSize} ${entry.winner ? 'text-primary' : 'text-slate-300'}`}>
                                            {entry.score ?? 0}
                                          </span>
                                        ) : null}
                                        {entry.winner ? <Trophy className="size-3 text-primary" /> : null}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </AutoFitContainer>
            )}

            {/* VIEW MODE: SPLIT (Active Boards + Upcoming Queue & Mobile Join) */}
            {viewMode === 'split' && (
              <AutoFitContainer key="split">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 w-full py-1 items-start">
                  {/* Left 7 cols: Active Dartboards Tiles */}
                  <div className="lg:col-span-7 flex flex-col gap-3">
                    <div className="flex items-center justify-between shrink-0">
                      <h2 className="text-lg font-black text-white tracking-tight flex items-center gap-2.5">
                        {t('boardsTitle')}
                        <span className="px-2 py-0.5 rounded-full bg-slate-800/80 border border-slate-700/60 text-xs font-bold text-slate-300">
                          {t('activeBoards', { active: activeBoardsCount, total: boards.length })}
                        </span>
                      </h2>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {boards.map((board) => {
                        const match = matches.find((m) => m.board_id === board.id);
                        const p1 = match?.player1_id ? playerMap.get(match.player1_id) : null;
                        const p2 = match?.player2_id ? playerMap.get(match.player2_id) : null;

                        return (
                          <TVBoardCard
                            key={board.id}
                            board={board}
                            match={match}
                            p1={p1}
                            p2={p2}
                            roundTitle={match ? getRoundTitle(match.round, match.phase_index ?? 0) : undefined}
                            variant="compact"
                            t={t}
                          />
                        );
                      })}
                    </div>
                  </div>

                  {/* Right 5 cols: Upcoming Match Queue & Live Mobile Follow Companion */}
                  <div className="lg:col-span-5 flex flex-col gap-4">
                    {/* Next Up Queue */}
                    <div className="flex flex-col gap-2.5">
                      <div className="flex items-center justify-between shrink-0">
                        <h2 className="text-lg font-black text-white tracking-tight flex items-center gap-2">
                          {t('upcomingMatches')}
                          {queuedMatches.length > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-slate-800 text-xs font-bold text-slate-300">
                              {queuedMatches.length}
                            </span>
                          )}
                        </h2>
                      </div>

                      {queuedMatches.length === 0 ? (
                        <div className="p-6 rounded-2xl border border-dashed border-slate-800 text-center text-slate-500 text-sm">
                          {t('noUpcoming')}
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2.5">
                          {queuedMatches.slice(0, 3).map((qMatch, idx) => {
                            const qP1 = qMatch.player1_id ? playerMap.get(qMatch.player1_id) : null;
                            const qP2 = qMatch.player2_id ? playerMap.get(qMatch.player2_id) : null;

                            return (
                              <div
                                key={qMatch.id}
                                className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-col gap-2 shadow-md hover:border-slate-700 transition-all shrink-0"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-extrabold uppercase tracking-wider text-sky-400">
                                    {getRoundTitle(qMatch.round, qMatch.phase_index ?? 0)}
                                  </span>
                                  <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-sky-500/10 text-sky-400 border border-sky-500/20">
                                    {idx === 0 ? 'On Deck' : `#${idx + 1} In Queue`}
                                  </span>
                                </div>

                                <div className="flex items-center justify-between gap-3 text-sm sm:text-base font-black text-white">
                                  <span className="truncate flex-1 text-right" title={qP1?.nickname}>
                                    {qP1?.nickname || '—'}
                                  </span>
                                  <span className="text-xs font-black text-amber-400 uppercase px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 shrink-0">
                                    VS
                                  </span>
                                  <span className="truncate flex-1 text-left" title={qP2?.nickname}>
                                    {qP2?.nickname || '—'}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Compact Mobile Follow Companion Card */}
                    <div className="p-3 sm:p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800 flex items-center gap-3.5 shadow-lg shrink-0">
                      <div className="p-2 bg-white rounded-xl shadow-md shrink-0">
                        <QRCodeSVG value={joinUrl} size={80} level="M" />
                      </div>

                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-xs font-black uppercase tracking-wider text-primary flex items-center gap-1.5">
                          <QrCode className="w-3.5 h-3.5" />
                          {t('scanToFollow')}
                        </span>
                        <span className="text-xs text-slate-400 line-clamp-1">
                          {origin ? `${origin.replace(/^https?:\/\//, '')}/join/${tournament.public_slug}` : `/join/${tournament.public_slug}`}
                        </span>
                        <span className="text-xs font-mono font-bold text-slate-300 truncate">
                          {joinUrl}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </AutoFitContainer>
            )}

            {/* VIEW MODE: QUEUE FOCUS */}
            {viewMode === 'queue' && (
              <AutoFitContainer key="queue">
                <div className="max-w-5xl mx-auto w-full flex flex-col gap-4 py-1">
                  <div className="flex items-center justify-between shrink-0">
                    <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-3">
                      {t('upcomingMatches')}
                      {queuedMatches.length > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-800/80 border border-slate-700/60 text-xs font-bold text-slate-300">
                          {queuedMatches.length}
                        </span>
                      )}
                    </h2>
                  </div>

                  {queuedMatches.length === 0 ? (
                    <div className="p-12 rounded-3xl border border-dashed border-slate-800 text-center text-slate-500 text-base">
                      {t('noUpcoming')}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {queuedMatches.map((m, idx) => {
                        const p1 = m.player1_id ? playerMap.get(m.player1_id) : null;
                        const p2 = m.player2_id ? playerMap.get(m.player2_id) : null;

                        return (
                          <div
                            key={m.id}
                            className="p-4 sm:p-5 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col gap-2.5 shadow-xl hover:border-slate-700 transition-all"
                          >
                            <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
                              <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-sky-400">
                                {getRoundTitle(m.round, m.phase_index ?? 0)}
                              </span>
                              <span className="text-xs font-black uppercase tracking-wider px-2 py-0.5 rounded-lg bg-sky-500/10 text-sky-400 border border-sky-500/20">
                                {idx === 0 ? 'On Deck' : `#${idx + 1} In Queue`}
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-3 py-1">
                              <div className="flex-1 p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-center">
                                <span className="font-black text-base sm:text-lg text-white truncate block">
                                  {p1?.nickname || '—'}
                                </span>
                              </div>

                              <span className="font-black text-xs sm:text-sm text-amber-400 uppercase px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20 shrink-0">
                                VS
                              </span>

                              <div className="flex-1 p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-center">
                                <span className="font-black text-base sm:text-lg text-white truncate block">
                                  {p2?.nickname || '—'}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </AutoFitContainer>
            )}
          </div>
        )}

        {/* ---------------------------------------------------------------------
            SCENARIO 3: TOURNAMENT COMPLETED (Champion Celebration Podium)
        --------------------------------------------------------------------- */}
        {tournament.status === 'completed' && (
          <AutoFitContainer key="completed">
            <div className="max-w-4xl w-full mx-auto flex flex-col items-center justify-center text-center gap-6 py-4">
              <div className="w-20 h-20 rounded-3xl bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-amber-300 shadow-2xl shadow-amber-500/30">
                <Crown className="w-10 h-10" />
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-xs sm:text-sm font-black tracking-widest text-amber-400 uppercase">
                  {t('champion')}
                </span>
                <h2 className="text-4xl sm:text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-amber-200 tracking-tight">
                  {championPlayer ? championPlayer.nickname : t('champion')}
                </h2>
                <p className="text-slate-400 text-sm sm:text-base max-w-md mx-auto">
                  {t('tournamentFinished')} • {tournament.name}
                </p>
              </div>

              {finalMatch && (
                <div className="p-5 sm:p-6 rounded-3xl bg-slate-900/90 border border-slate-800 flex items-center gap-6 sm:gap-8 text-xl sm:text-2xl font-black font-mono shadow-2xl">
                  <span className="text-white text-lg sm:text-xl">
                    {playerMap.get(finalMatch.player1_id || '')?.nickname || 'P1'}
                  </span>
                  <span className="px-4 py-1.5 bg-amber-500/20 text-amber-300 rounded-2xl border border-amber-500/40 text-2xl sm:text-3xl font-black">
                    {finalMatch.player1_legs_won ?? 0} : {finalMatch.player2_legs_won ?? 0}
                  </span>
                  <span className="text-white text-lg sm:text-xl">
                    {playerMap.get(finalMatch.player2_id || '')?.nickname || 'P2'}
                  </span>
                </div>
              )}
            </div>
          </AutoFitContainer>
        )}
      </main>

      {/* =========================================================================
          BOTTOM TICKER (Clean, high contrast, broadcast sponsor bar)
      ========================================================================= */}
      <footer className="border-t border-slate-800/80 bg-slate-950/90 px-6 py-2 flex items-center justify-between gap-4 shrink-0 z-30">
        {/* Left: Sponsor / Venue Banner Content */}
        <div className="flex items-center gap-3 min-w-0">
          {ads.length > 0 && ads[currentAdIndex] ? (
            <div className="flex items-center gap-3 min-w-0 animate-in fade-in duration-500">
              {ads[currentAdIndex].image_url && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={ads[currentAdIndex].image_url}
                  alt={ads[currentAdIndex].title || 'Sponsor'}
                  className="h-5 max-w-[100px] object-contain rounded shrink-0"
                />
              )}
              <span className="font-extrabold text-xs text-slate-200 truncate">
                {ads[currentAdIndex].title || t('defaultSponsorText')}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-extrabold text-xs text-slate-200 truncate">
                {t('defaultSponsorText')}
              </span>
              <span className="text-xs text-slate-400 hidden sm:inline truncate">
                • {t('defaultSponsorSubtext')}
              </span>
            </div>
          )}
        </div>

        {/* Right: Quick Join Slug */}
        <span className="px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-800 text-white font-mono font-bold text-xs shrink-0">
          /{tournament.public_slug}
        </span>
      </footer>
    </div>
  );
}
