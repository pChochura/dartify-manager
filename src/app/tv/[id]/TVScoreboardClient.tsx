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
      .subscribe();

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

  // Matches by round
  const maxRound = useMemo(
    () => matches.reduce((max, m) => Math.max(max, m.round), 1),
    [matches]
  );

  const matchesByRound = useMemo(() => {
    const rounds: MatchRow[][] = [];
    for (let r = 1; r <= maxRound; r++) {
      rounds.push(
        matches
          .filter((m) => m.round === r)
          .sort((a, b) => a.match_order - b.match_order)
      );
    }
    return rounds;
  }, [matches, maxRound]);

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

  // Champion
  const finalMatch = matches.find((m) => m.round === maxRound && m.match_order === 1);
  const championPlayer =
    finalMatch && finalMatch.winner_id ? playerMap.get(finalMatch.winner_id) : null;

  const joinUrl = origin ? `${origin}/join/${tournament.public_slug}` : `/join/${tournament.public_slug}`;

  // Robust round title localization (Finał, Półfinały, Ćwierćfinały, I Runda, etc.)
  const getRoundTitle = (round: number, total: number) => {
    if (round === total) return tBracket('final');
    if (round === total - 1) return tBracket('semifinals');
    if (round === total - 2) return tBracket('quarterfinals');
    if (round === 1) return tBracket('round1');
    return tBracket('round', { round });
  };

  return (
    <div
      ref={containerRef}
      className="min-h-screen bg-[#07090e] text-slate-100 flex flex-col justify-between overflow-x-hidden select-none font-sans"
    >
      {/* =========================================================================
          TOP TV HEADER BAR (Clean, decluttered, no distracting live pills)
      ========================================================================= */}
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md px-6 py-3.5 flex items-center justify-between gap-4 shrink-0 z-30">
        {/* Left: Brand & Tournament Name */}
        <div className="flex items-center gap-4 min-w-0">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-primary/20 border border-primary/40 flex items-center justify-center text-primary shadow-sm shadow-primary/20">
              <Tv className="w-5 h-5 text-sky-400" />
            </div>
            <span className="text-sm font-black tracking-widest text-primary uppercase">
              DARTIFY TV
            </span>
          </div>

          <div className="h-6 w-px bg-slate-800 hidden sm:block shrink-0" />

          {/* Tournament Title */}
          <h1 className="text-lg sm:text-xl font-extrabold tracking-tight truncate max-w-sm sm:max-w-md text-white">
            {tournament.name}
          </h1>
        </div>

        {/* Center: View Switcher Tabs (when in progress) */}
        {tournament.status === 'in_progress' && (
          <div className="hidden md:flex items-center gap-1 bg-slate-900/90 border border-slate-800 p-1 rounded-xl shadow-inner shrink-0">
            <button
              onClick={() => {
                setViewMode('split');
                setAutoRotate(false);
              }}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'split'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t('views.split')}
            </button>
            <button
              onClick={() => {
                setViewMode('boards');
                setAutoRotate(false);
              }}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'boards'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t('views.boards')}
            </button>
            <button
              onClick={() => {
                setViewMode('bracket');
                setAutoRotate(false);
              }}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'bracket'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t('views.bracket')}
            </button>
            <button
              onClick={() => {
                setViewMode('queue');
                setAutoRotate(false);
              }}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'queue'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t('views.queue')}
            </button>
          </div>
        )}

        {/* Right: Auto-rotate, Clock & Fullscreen (no useless volume button) */}
        <div className="flex items-center gap-3 shrink-0">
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
              <span className="hidden lg:inline text-xs font-semibold">
                {t('autoRotate')}
              </span>
            </Button>
          )}

          {/* Clock Display */}
          <div className="hidden sm:flex items-center gap-1.5 bg-slate-900/80 border border-slate-800/80 px-2.5 py-1 rounded-xl text-xs font-mono font-bold text-slate-300">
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
          VICTORY CELEBRATION TOAST (Minimalist & clean on match settlement)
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
          MAIN TV CONTENT PRESENTATION AREA
      ========================================================================= */}
      <main className="flex-1 p-6 md:p-8 flex flex-col justify-center min-w-0">
        {/* ---------------------------------------------------------------------
            SCENARIO 1: TOURNAMENT IS OPEN (Waiting Lobby / Registration Phase)
        --------------------------------------------------------------------- */}
        {tournament.status === 'open' && (
          <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center py-4">
            {/* Left 7 cols: Tournament Rules & Registered Players List */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight">
                  {tournament.name}
                </h2>
                <p className="text-slate-400 text-sm sm:text-base leading-relaxed">
                  {t('tournamentOpenDesc')}
                </p>
              </div>

              {/* Tournament Specs Summary */}
              <div className="flex flex-wrap gap-4 text-sm text-slate-300 p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
                <span className="font-bold">{tournament.game_mode} Double Out</span>
                <span className="text-slate-600">•</span>
                <span className="font-bold">{t('firstToLegs', { count: tournament.legs_to_win })}</span>
                <span className="text-slate-600">•</span>
                <span className="font-bold">{t('boardsCount', { count: boards.length })}</span>
              </div>

              {/* Registered Players List */}
              <div className="flex flex-col gap-3">
                <span className="text-sm font-bold text-slate-200">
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
                        className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center gap-2.5 shadow-sm"
                      >
                        <div className="w-6 h-6 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 font-mono font-bold text-xs flex items-center justify-center shrink-0">
                          #{idx + 1}
                        </div>
                        <span className="font-bold text-sm truncate text-slate-100">
                          {player.nickname}
                        </span>
                      </div>
                    ))}
                    {players.length > 15 && (
                      <div className="p-2.5 rounded-xl bg-slate-900/40 border border-dashed border-slate-800 flex items-center justify-center text-xs text-slate-400 font-medium">
                        +{players.length - 15}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right 5 cols: Giant QR Code Card */}
            <div className="lg:col-span-5 flex flex-col items-center justify-center p-8 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-2xl text-center gap-4">
              <span className="text-xs font-black tracking-widest text-primary uppercase flex items-center gap-1.5">
                <QrCode className="w-4 h-4" />
                {t('scanToJoin')}
              </span>

              <div className="p-4 bg-white rounded-2xl shadow-xl flex items-center justify-center">
                <QRCodeSVG value={joinUrl} size={220} level="M" />
              </div>

              <span className="text-xs font-mono font-bold text-slate-300 break-all max-w-xs">
                {joinUrl}
              </span>
            </div>
          </div>
        )}

        {/* ---------------------------------------------------------------------
            SCENARIO 2: TOURNAMENT IN PROGRESS (Live Boards, Bracket & Split View)
        --------------------------------------------------------------------- */}
        {tournament.status === 'in_progress' && (
          <div className="w-full flex-1 flex flex-col justify-center min-w-0">
            {/* VIEW MODE: BOARDS FOCUS */}
            {viewMode === 'boards' && (
              <div className="flex flex-col gap-5 w-full">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-black text-white">
                    {t('boardsTitle')}
                  </h2>
                </div>

                {/* Boards Responsive Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 w-full">
                  {boards.map((board) => {
                    const match = matches.find((m) => m.board_id === board.id);
                    const p1 = match?.player1_id ? playerMap.get(match.player1_id) : null;
                    const p2 = match?.player2_id ? playerMap.get(match.player2_id) : null;
                    const isActive = board.status === 'active' && match;

                    return (
                      <div
                        key={board.id}
                        className={`p-5 rounded-2xl border transition-all flex flex-col justify-between min-h-[180px] shadow-lg ${
                          isActive
                            ? 'bg-slate-900/95 border-primary/50 ring-1 ring-primary/40 shadow-primary/10'
                            : 'bg-slate-950/60 border-slate-800/80 opacity-75'
                        }`}
                      >
                        {/* Board Header (Decluttered, clean round name on right) */}
                        <div className="flex items-center justify-between pb-3 border-b border-slate-800/60">
                          <div className="flex items-center gap-2">
                            <span className="font-black text-base text-white">
                              {t('board', { number: board.board_number })}
                            </span>
                            {isActive && (
                              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse" />
                            )}
                          </div>

                          {isActive && match && (
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                              {getRoundTitle(match.round, maxRound)}
                            </span>
                          )}
                        </div>

                        {/* Match Body: Large TV leg scores */}
                        {isActive && match ? (
                          <div className="flex items-center justify-between gap-3 py-3">
                            {/* Player 1 */}
                            <div className="flex-1 min-w-0 flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-950/70 border border-slate-800/80">
                              <span className="font-extrabold text-base sm:text-lg truncate text-white" title={p1?.nickname}>
                                {p1?.nickname || '—'}
                              </span>
                              <span className="font-mono font-black text-2xl sm:text-3xl text-emerald-400 shrink-0">
                                {match.player1_legs_won ?? 0}
                              </span>
                            </div>

                            <span className="font-black text-xs text-slate-600 uppercase">VS</span>

                            {/* Player 2 */}
                            <div className="flex-1 min-w-0 flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-950/70 border border-slate-800/80">
                              <span className="font-extrabold text-base sm:text-lg truncate text-white" title={p2?.nickname}>
                                {p2?.nickname || '—'}
                              </span>
                              <span className="font-mono font-black text-2xl sm:text-3xl text-emerald-400 shrink-0">
                                {match.player2_legs_won ?? 0}
                              </span>
                            </div>
                          </div>
                        ) : (
                          /* Idle Board State */
                          <div className="py-6 flex flex-col items-center justify-center text-center gap-1">
                            <Target className="w-6 h-6 text-slate-700 mb-1" />
                            <span className="text-xs text-slate-500 font-medium">{t('boardWaiting')}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* VIEW MODE: BRACKET FOCUS (Centered at all times) */}
            {viewMode === 'bracket' && (
              <div className="flex-1 flex flex-col justify-center items-center w-full my-auto min-h-0">
                <div className="text-center w-full mb-3">
                  <h2 className="text-xl sm:text-2xl font-black text-white">
                    {t('views.bracket')}
                  </h2>
                </div>

                {/* Horizontal Scrollable Bracket Canvas with centered content */}
                <div className="w-full overflow-x-auto pb-6 pt-2 stylized-scrollbar scroll-smooth flex flex-1">
                  <div className="min-w-max m-auto flex items-stretch justify-center gap-8 px-6 py-2">
                    {matchesByRound.map((roundMatches, roundIdx) => {
                      const currentRound = roundIdx + 1;
                      const roundTitle = getRoundTitle(currentRound, maxRound);

                      return (
                        <div key={currentRound} className="flex flex-col w-[260px] sm:w-[280px]">
                          {/* Round Header */}
                          <div className="mb-4 pb-2 border-b border-slate-800 text-center">
                            <span className="font-black text-xs sm:text-sm uppercase tracking-wider text-slate-300">
                              {roundTitle}
                            </span>
                          </div>

                          <div className="flex flex-col justify-center flex-1 gap-5">
                            {roundMatches.map((match) => {
                              const p1 = match.player1_id ? playerMap.get(match.player1_id) : null;
                              const p2 = match.player2_id ? playerMap.get(match.player2_id) : null;
                              const isP1Winner = match.winner_id && match.winner_id === match.player1_id;
                              const isP2Winner = match.winner_id && match.winner_id === match.player2_id;
                              const board = match.board_id ? boardMap.get(match.board_id) : null;
                              const isLive = match.status === 'in_progress';
                              const hasStarted = isLive || match.status === 'completed' || match.status === 'walkover';

                              const p1Name = p1 ? p1.nickname : match.status === 'bye' ? tBracket('bye') : tBracket('tbd');
                              const p2Name = p2 ? p2.nickname : match.status === 'bye' ? tBracket('bye') : tBracket('tbd');

                              return (
                                <div
                                  key={match.id}
                                  className={`rounded-xl border p-2.5 flex flex-col gap-1.5 transition-all ${
                                    isLive
                                      ? 'bg-slate-900 border-primary ring-1 ring-primary shadow-lg shadow-primary/10'
                                      : 'bg-slate-950/70 border-slate-800/80'
                                  }`}
                                >
                                  {/* Clean Board indicator if in play */}
                                  {board && isLive && (
                                    <div className="flex items-center justify-end">
                                      <span className="text-[10px] font-bold text-sky-400">
                                        {tBracket('boardBadge', { number: board.board_number })}
                                      </span>
                                    </div>
                                  )}

                                  {/* Player 1 Row */}
                                  <div
                                    className={`flex items-center justify-between p-2 rounded-lg text-xs font-bold transition-colors ${
                                      isP1Winner
                                        ? 'bg-primary/20 text-white font-extrabold ring-1 ring-primary/40'
                                        : 'text-slate-300'
                                    }`}
                                  >
                                    <span className="truncate">{p1Name}</span>
                                    <span className="font-mono text-sm ml-2">
                                      {hasStarted ? (match.player1_legs_won ?? 0) : '—'}
                                    </span>
                                  </div>

                                  {/* Player 2 Row */}
                                  <div
                                    className={`flex items-center justify-between p-2 rounded-lg text-xs font-bold transition-colors ${
                                      isP2Winner
                                        ? 'bg-primary/20 text-white font-extrabold ring-1 ring-primary/40'
                                        : 'text-slate-300'
                                    }`}
                                  >
                                    <span className="truncate">{p2Name}</span>
                                    <span className="font-mono text-sm ml-2">
                                      {hasStarted ? (match.player2_legs_won ?? 0) : '—'}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* VIEW MODE: SPLIT (Active Boards + Upcoming Queue & Mobile Join) */}
            {viewMode === 'split' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full items-start">
                {/* Left 7 cols: Active Dartboards Tiles */}
                <div className="lg:col-span-7 flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-black text-white">
                      {t('boardsTitle')}
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {boards.map((board) => {
                      const match = matches.find((m) => m.board_id === board.id);
                      const p1 = match?.player1_id ? playerMap.get(match.player1_id) : null;
                      const p2 = match?.player2_id ? playerMap.get(match.player2_id) : null;
                      const isActive = board.status === 'active' && match;

                      return (
                        <div
                          key={board.id}
                          className={`p-4 rounded-2xl border transition-all flex flex-col justify-between min-h-[160px] shadow-md ${
                            isActive
                              ? 'bg-slate-900/95 border-primary/50 ring-1 ring-primary/40'
                              : 'bg-slate-950/60 border-slate-800/80 opacity-70'
                          }`}
                        >
                          <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
                            <div className="flex items-center gap-2">
                              <span className="font-black text-sm text-white">
                                {t('board', { number: board.board_number })}
                              </span>
                              {isActive && (
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse" />
                              )}
                            </div>
                            {isActive && match && (
                              <span className="text-[11px] font-bold text-slate-400 uppercase">
                                {getRoundTitle(match.round, maxRound)}
                              </span>
                            )}
                          </div>

                          {isActive && match ? (
                            <div className="flex items-center justify-between gap-2 py-2">
                              <div className="flex-1 min-w-0 p-2 rounded-lg bg-slate-950/80 border border-slate-800 flex items-center justify-between">
                                <span className="font-extrabold text-sm truncate text-white">
                                  {p1?.nickname || '—'}
                                </span>
                                <span className="font-mono font-black text-xl text-emerald-400 ml-1">
                                  {match.player1_legs_won ?? 0}
                                </span>
                              </div>

                              <span className="text-[10px] font-bold text-slate-600">VS</span>

                              <div className="flex-1 min-w-0 p-2 rounded-lg bg-slate-950/80 border border-slate-800 flex items-center justify-between">
                                <span className="font-extrabold text-sm truncate text-white">
                                  {p2?.nickname || '—'}
                                </span>
                                <span className="font-mono font-black text-xl text-emerald-400 ml-1">
                                  {match.player2_legs_won ?? 0}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="py-4 text-center text-xs text-slate-500">
                              {t('boardWaiting')}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Right 5 cols: Upcoming Match Queue & Live Mobile Follow QR */}
                <div className="lg:col-span-5 flex flex-col gap-5">
                  {/* Next Up Queue (Matches design of queue tab) */}
                  <div className="flex flex-col gap-3">
                    <h2 className="text-lg font-black text-white">
                      {t('upcomingMatches')}
                    </h2>

                    {queuedMatches.length === 0 ? (
                      <div className="p-8 rounded-2xl border border-dashed border-slate-800 text-center text-slate-500 text-sm">
                        {t('noUpcoming')}
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3">
                        {queuedMatches.slice(0, 3).map((qMatch) => {
                          const qP1 = qMatch.player1_id ? playerMap.get(qMatch.player1_id) : null;
                          const qP2 = qMatch.player2_id ? playerMap.get(qMatch.player2_id) : null;

                          return (
                            <div
                              key={qMatch.id}
                              className="p-4 sm:p-5 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col gap-2.5 shadow-md"
                            >
                              <div className="text-xs font-bold text-slate-400 uppercase">
                                {getRoundTitle(qMatch.round, maxRound)}
                              </div>

                              <div className="flex items-center justify-between gap-3 text-base sm:text-lg font-black text-white">
                                <span className="truncate flex-1 text-right">{qP1?.nickname || '—'}</span>
                                <span className="text-xs text-slate-600 uppercase px-2">VS</span>
                                <span className="truncate flex-1 text-left">{qP2?.nickname || '—'}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* QR Card for pub players: Bigger QR code and URL below it */}
                  <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-col items-center justify-center text-center gap-3.5 shadow-lg">
                    <span className="text-xs font-black uppercase tracking-wider text-primary">
                      {t('scanToFollow')}
                    </span>

                    <div className="p-3.5 bg-white rounded-2xl shadow-xl flex items-center justify-center">
                      <QRCodeSVG value={joinUrl} size={150} level="M" />
                    </div>

                    <span className="text-xs sm:text-sm font-mono font-bold text-slate-300 break-all max-w-xs">
                      {joinUrl}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* VIEW MODE: QUEUE FOCUS */}
            {viewMode === 'queue' && (
              <div className="max-w-4xl mx-auto w-full flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-black text-white">
                    {t('upcomingMatches')}
                  </h2>
                </div>

                {queuedMatches.length === 0 ? (
                  <div className="p-12 rounded-3xl border border-dashed border-slate-800 text-center text-slate-500 text-sm">
                    {t('noUpcoming')}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {queuedMatches.map((m) => {
                      const p1 = m.player1_id ? playerMap.get(m.player1_id) : null;
                      const p2 = m.player2_id ? playerMap.get(m.player2_id) : null;

                      return (
                        <div
                          key={m.id}
                          className="p-5 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col gap-3 shadow-lg"
                        >
                          <div className="text-xs font-bold text-slate-400 uppercase">
                            {getRoundTitle(m.round, maxRound)}
                          </div>

                          <div className="flex items-center justify-between gap-3 text-lg font-black text-white">
                            <span className="truncate flex-1 text-right">{p1?.nickname || '—'}</span>
                            <span className="text-xs text-slate-600 uppercase px-2">VS</span>
                            <span className="truncate flex-1 text-left">{p2?.nickname || '—'}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ---------------------------------------------------------------------
            SCENARIO 3: TOURNAMENT COMPLETED (Champion Celebration Podium)
        --------------------------------------------------------------------- */}
        {tournament.status === 'completed' && (
          <div className="max-w-4xl w-full mx-auto flex flex-col items-center justify-center text-center gap-6 py-8">
            <div className="w-20 h-20 rounded-3xl bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-amber-300 shadow-2xl shadow-amber-500/30">
              <Crown className="w-10 h-10" />
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-black tracking-widest text-amber-400 uppercase">
                {t('champion')}
              </span>
              <h2 className="text-4xl sm:text-6xl font-black text-white tracking-tight">
                {championPlayer ? championPlayer.nickname : t('champion')}
              </h2>
              <p className="text-slate-400 text-sm max-w-md mx-auto">
                {t('tournamentFinished')} • {tournament.name}
              </p>
            </div>

            {finalMatch && (
              <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center gap-6 text-xl font-black font-mono">
                <span className="text-slate-300">
                  {playerMap.get(finalMatch.player1_id || '')?.nickname || 'P1'}
                </span>
                <span className="px-3 py-1 bg-amber-500/20 text-amber-300 rounded-xl border border-amber-500/40">
                  {finalMatch.player1_legs_won ?? 0} : {finalMatch.player2_legs_won ?? 0}
                </span>
                <span className="text-slate-300">
                  {playerMap.get(finalMatch.player2_id || '')?.nickname || 'P2'}
                </span>
              </div>
            )}
          </div>
        )}
      </main>

      {/* =========================================================================
          BOTTOM TICKER (Clean, no distracting [SPONSOR] badge or tiny code label)
      ========================================================================= */}
      <footer className="border-t border-slate-800/80 bg-slate-950/90 px-6 py-3 flex items-center justify-between gap-4 shrink-0 z-30">
        {/* Left: Sponsor / Venue Banner Content */}
        <div className="flex items-center gap-3 min-w-0">
          {ads.length > 0 && ads[currentAdIndex] ? (
            <div className="flex items-center gap-3 min-w-0 animate-in fade-in duration-500">
              {ads[currentAdIndex].image_url && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={ads[currentAdIndex].image_url}
                  alt={ads[currentAdIndex].title || 'Sponsor'}
                  className="h-6 max-w-[120px] object-contain rounded shrink-0"
                />
              )}
              <span className="font-bold text-xs text-slate-200 truncate">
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
        <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-white font-mono font-bold text-xs shrink-0">
          /{tournament.public_slug}
        </span>
      </footer>
    </div>
  );
}
