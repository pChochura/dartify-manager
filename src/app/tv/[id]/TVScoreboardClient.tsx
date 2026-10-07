'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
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
  Trophy, 
  Target, 
  Layers, 
  Clock, 
  Flame, 
  Crown, 
  Volume2, 
  VolumeX, 
  QrCode, 
  Users, 
  ArrowRight, 
  Sparkles,
  Radio
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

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
  const [isMuted, setIsMuted] = useState(true);
  const [currentAdIndex, setCurrentAdIndex] = useState(0);
  const [origin, setOrigin] = useState('');
  const [celebration, setCelebration] = useState<{
    show: boolean;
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

  // Web Audio API chime generator
  const playVictoryChime = useCallback(() => {
    if (isMuted || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.12);
        gain.gain.setValueAtTime(0, ctx.currentTime + idx * 0.12);
        gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + idx * 0.12 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.12 + 0.4);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.12);
        osc.stop(ctx.currentTime + idx * 0.12 + 0.45);
      });
    } catch {
      // Audio not permitted or suspended by browser
    }
  }, [isMuted]);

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
                // Trigger celebration
                const winPlayer = players.find((p) => p.id === updated.winner_id);
                setCelebration({
                  show: true,
                  title: winPlayer ? winPlayer.nickname : 'Mecz Zakończony',
                  subtitle: `Runda ${updated.round} • Mecz #${updated.match_order}`,
                });
                playVictoryChime();
                setTimeout(() => setCelebration(null), 7000);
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
  }, [tournament.id, players, playVictoryChime]);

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

  const getRoundTitle = (round: number, total: number) => {
    const diff = total - round;
    if (diff === 0) return tBracket('roundTitles.final') || 'Finał';
    if (diff === 1) return tBracket('roundTitles.semi') || 'Półfinały';
    if (diff === 2) return tBracket('roundTitles.quarter') || 'Ćwierćfinały';
    return t('round', { round });
  };

  const activeBoardsCount = boards.filter((b) => b.status === 'active').length;

  return (
    <div
      ref={containerRef}
      className="min-h-screen bg-[#07090e] text-slate-100 flex flex-col justify-between overflow-x-hidden select-none font-sans"
    >
      {/* =========================================================================
          TOP TV HEADER BAR (Clock, Tournament Info, View Toggles & Fullscreen)
      ========================================================================= */}
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md px-6 py-3.5 flex items-center justify-between gap-4 shrink-0 z-30">
        {/* Left: Brand, Live indicator & Tournament Name */}
        <div className="flex items-center gap-4 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-primary/20 border border-primary/40 flex items-center justify-center text-primary shadow-sm shadow-primary/20">
              <Tv className="w-5 h-5 text-sky-400" />
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-black tracking-widest text-primary uppercase">
                DARTIFY TV
              </span>
              <span className="text-[10px] text-slate-400 font-mono">16:9 LIVE DISPLAY</span>
            </div>
          </div>

          <div className="h-6 w-px bg-slate-800 hidden sm:block shrink-0" />

          {/* Tournament Title & Status */}
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight truncate max-w-xs sm:max-w-md text-white">
              {tournament.name}
            </h1>

            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider border flex items-center gap-1.5 shrink-0 ${
                tournament.status === 'in_progress'
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-400 animate-pulse'
                  : tournament.status === 'completed'
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
              }`}
            >
              {tournament.status === 'in_progress' && (
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
              )}
              {tournament.status === 'in_progress'
                ? t('status.in_progress')
                : tournament.status === 'completed'
                ? t('status.completed')
                : t('status.open')}
            </span>
          </div>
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
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all relative ${
                viewMode === 'queue'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t('views.queue')}
              {queuedMatches.length > 0 && (
                <span className="ml-1.5 px-1.5 py-0.2 bg-amber-500 text-slate-950 font-mono text-[10px] rounded-full">
                  {queuedMatches.length}
                </span>
              )}
            </button>
          </div>
        )}

        {/* Right: Auto-rotate, Sound, Clock & Fullscreen */}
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
              <span className="hidden lg:inline text-[11px] font-semibold">
                {t('autoRotate')}: {autoRotate ? t('autoRotateOn') : t('autoRotateOff')}
              </span>
            </Button>
          )}

          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsMuted(!isMuted)}
            className="w-8 h-8 rounded-xl text-slate-400 hover:text-white"
            title={isMuted ? 'Włącz dźwięki' : 'Wycisz dźwięki'}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-slate-500" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </Button>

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
          VICTORY CELEBRATION FLASH OVERLAY (Triggered on match settlement)
      ========================================================================= */}
      {celebration && (
        <div className="fixed top-16 right-6 z-50 animate-in fade-in slide-in-from-top-4 duration-300 pointer-events-none">
          <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/20 via-primary/20 to-amber-500/20 border border-amber-500/50 shadow-2xl backdrop-blur-xl flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-amber-500/30 border border-amber-400 flex items-center justify-center text-amber-300 shrink-0">
              <Trophy className="w-6 h-6 animate-bounce" />
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] uppercase font-bold text-amber-400 tracking-wider">
                Zwycięzca meczu!
              </span>
              <span className="text-lg font-black text-white">{celebration.title}</span>
              <span className="text-xs text-slate-300">{celebration.subtitle}</span>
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
            {/* Left 7 cols: Tournament Rules & Live Registered Players List */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <span className="text-xs uppercase font-extrabold tracking-widest text-emerald-400 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  {t('tournamentOpen')}
                </span>
                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight">
                  {tournament.name}
                </h2>
                <p className="text-slate-400 text-sm sm:text-base leading-relaxed">
                  {t('tournamentOpenDesc')}
                </p>
              </div>

              {/* Tournament Specs Ribbon */}
              <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
                <div className="flex flex-col">
                  <span className="text-[10px] text-slate-400 uppercase font-bold">Tryb Gry</span>
                  <span className="text-base font-extrabold text-white">{tournament.game_mode} D.O.</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] text-slate-400 uppercase font-bold">Dystans</span>
                  <span className="text-base font-extrabold text-white">Do {tournament.legs_to_win} legów</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] text-slate-400 uppercase font-bold">Tarcze lokalu</span>
                  <span className="text-base font-extrabold text-white">{boards.length} tarcz</span>
                </div>
              </div>

              {/* Registered Players List */}
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold flex items-center gap-2 text-slate-200">
                    <Users className="w-4 h-4 text-primary" />
                    {t('registeredPlayers', { count: players.length, max: tournament.max_players })}
                  </span>
                  <Badge variant="outline" className="font-mono text-xs text-emerald-400 border-emerald-500/30">
                    {players.length} graczy
                  </Badge>
                </div>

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
                        +{players.length - 15} więcej...
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right 5 cols: Giant QR Code Card */}
            <div className="lg:col-span-5 flex flex-col items-center justify-center p-8 rounded-3xl bg-gradient-to-b from-slate-900/90 to-slate-950/90 border border-slate-800 shadow-2xl text-center gap-4">
              <span className="text-xs font-black tracking-widest text-primary uppercase flex items-center gap-1.5">
                <QrCode className="w-4 h-4" />
                {t('scanToJoin')}
              </span>

              <div className="p-4 bg-white rounded-2xl shadow-xl flex items-center justify-center">
                <QRCodeSVG value={joinUrl} size={220} level="M" />
              </div>

              <div className="flex flex-col gap-1 max-w-xs">
                <span className="text-xs font-mono font-bold text-slate-300 break-all">
                  {joinUrl}
                </span>
                <span className="text-[11px] text-slate-400">
                  Zeskanuj aparat telefonu, aby zagrać
                </span>
              </div>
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
                  <h2 className="text-xl font-black text-white flex items-center gap-2">
                    <Radio className="w-5 h-5 text-rose-500 animate-pulse" />
                    {t('boardsTitle')}
                  </h2>
                  <span className="text-xs font-mono font-bold text-slate-400">
                    {t('activeBoards', { active: activeBoardsCount, total: boards.length })}
                  </span>
                </div>

                {/* Boards Responsive Grid (up to 4 cols) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 w-full">
                  {boards.map((board) => {
                    const match = matches.find((m) => m.board_id === board.id);
                    const p1 = match?.player1_id ? playerMap.get(match.player1_id) : null;
                    const p2 = match?.player2_id ? playerMap.get(match.player2_id) : null;
                    const isActive = board.status === 'active' && match;

                    return (
                      <div
                        key={board.id}
                        className={`p-5 rounded-2xl border transition-all flex flex-col justify-between min-h-[190px] shadow-lg ${
                          isActive
                            ? 'bg-slate-900/95 border-primary/50 ring-1 ring-primary/40 shadow-primary/10'
                            : 'bg-slate-950/60 border-slate-800/80 opacity-75'
                        }`}
                      >
                        {/* Board Header */}
                        <div className="flex items-center justify-between pb-3 border-b border-slate-800/60">
                          <div className="flex items-center gap-2">
                            <span className="font-black text-base text-white">
                              {t('board', { number: board.board_number })}
                            </span>
                            {isActive && (
                              <span className="flex h-2.5 w-2.5 relative">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500" />
                              </span>
                            )}
                          </div>

                          <Badge
                            variant="outline"
                            className={`text-[10px] font-bold uppercase tracking-wider ${
                              isActive
                                ? 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                                : 'bg-slate-900 text-slate-400 border-slate-800'
                            }`}
                          >
                            {isActive ? t('boardLive') : t('boardIdle')}
                          </Badge>
                        </div>

                        {/* Match Body */}
                        {isActive && match ? (
                          <div className="flex flex-col py-3 gap-2 flex-1 justify-center">
                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                              {getRoundTitle(match.round, maxRound)} • {t('match', { order: match.match_order })}
                            </span>

                            {/* Player 1 vs Player 2 Comparison with large TV scores */}
                            <div className="flex items-center justify-between gap-3">
                              {/* Player 1 */}
                              <div className="flex-1 min-w-0 flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-950/70 border border-slate-800/80">
                                <span className="font-extrabold text-base truncate text-white" title={p1?.nickname}>
                                  {p1?.nickname || 'Gracz 1'}
                                </span>
                                <span className="font-mono font-black text-2xl text-emerald-400 shrink-0">
                                  {match.player1_legs_won ?? 0}
                                </span>
                              </div>

                              <span className="font-black text-xs text-slate-500 uppercase">VS</span>

                              {/* Player 2 */}
                              <div className="flex-1 min-w-0 flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-950/70 border border-slate-800/80">
                                <span className="font-extrabold text-base truncate text-white" title={p2?.nickname}>
                                  {p2?.nickname || 'Gracz 2'}
                                </span>
                                <span className="font-mono font-black text-2xl text-emerald-400 shrink-0">
                                  {match.player2_legs_won ?? 0}
                                </span>
                              </div>
                            </div>
                          </div>
                        ) : (
                          /* Idle Board State */
                          <div className="py-6 flex flex-col items-center justify-center text-center gap-1">
                            <Target className="w-7 h-7 text-slate-700 mb-1" />
                            <span className="text-xs text-slate-400 font-semibold">{t('boardWaiting')}</span>
                          </div>
                        )}

                        {/* Board Footer / Distance rule */}
                        <div className="pt-2 border-t border-slate-800/40 text-[10px] text-slate-500 font-medium flex items-center justify-between">
                          <span>{t('firstToLegs', { count: tournament.legs_to_win })}</span>
                          <span className="font-mono">{tournament.game_mode}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* VIEW MODE: BRACKET FOCUS */}
            {viewMode === 'bracket' && (
              <div className="flex flex-col gap-4 w-full">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-black text-white flex items-center gap-2">
                    <Layers className="w-5 h-5 text-primary" />
                    {t('views.bracket')}
                  </h2>
                  {championPlayer && (
                    <Badge className="bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold px-3 py-1 text-xs gap-1.5">
                      <Crown className="w-4 h-4 text-amber-400" />
                      {t('champion')}: {championPlayer.nickname}
                    </Badge>
                  )}
                </div>

                {/* Horizontal Scrollable Bracket Canvas with stylized scrollbar */}
                <div className="overflow-x-auto pb-4 pt-2 stylized-scrollbar scroll-smooth">
                  <div className="flex items-stretch gap-6 min-w-max">
                    {matchesByRound.map((roundMatches, roundIdx) => {
                      const currentRound = roundIdx + 1;
                      const roundTitle = getRoundTitle(currentRound, maxRound);

                      return (
                        <div key={currentRound} className="flex flex-col w-[260px] sm:w-[280px]">
                          <div className="mb-3 pb-2 border-b border-slate-800 flex items-center justify-between">
                            <span className="font-black text-xs uppercase tracking-wider text-slate-400">
                              {roundTitle}
                            </span>
                            <span className="text-[10px] font-mono text-slate-500">
                              {roundMatches.length} {roundMatches.length === 1 ? 'mecz' : 'mecze'}
                            </span>
                          </div>

                          <div className="flex flex-col justify-around flex-1 gap-4">
                            {roundMatches.map((match) => {
                              const p1 = match.player1_id ? playerMap.get(match.player1_id) : null;
                              const p2 = match.player2_id ? playerMap.get(match.player2_id) : null;
                              const isP1Winner = match.winner_id && match.winner_id === match.player1_id;
                              const isP2Winner = match.winner_id && match.winner_id === match.player2_id;
                              const board = match.board_id ? boardMap.get(match.board_id) : null;
                              const isLive = match.status === 'in_progress';

                              return (
                                <div
                                  key={match.id}
                                  className={`rounded-xl border p-3 flex flex-col gap-2 transition-all ${
                                    isLive
                                      ? 'bg-slate-900 border-primary ring-1 ring-primary shadow-lg shadow-primary/10'
                                      : 'bg-slate-950/70 border-slate-800/80'
                                  }`}
                                >
                                  {/* Match Tag */}
                                  <div className="flex items-center justify-between text-[10px]">
                                    <span className="font-mono text-slate-500">#{match.match_order}</span>
                                    {board && (
                                      <Badge variant="outline" className="text-[9px] font-mono text-amber-400 border-amber-500/30">
                                        Tarcza #{board.board_number}
                                      </Badge>
                                    )}
                                  </div>

                                  {/* Player 1 Row */}
                                  <div
                                    className={`flex items-center justify-between p-1.5 rounded-lg text-xs font-bold ${
                                      isP1Winner
                                        ? 'bg-primary/20 text-white font-extrabold'
                                        : 'text-slate-300'
                                    }`}
                                  >
                                    <span className="truncate">{p1 ? p1.nickname : '—'}</span>
                                    <span className="font-mono text-sm ml-2">
                                      {match.player1_legs_won ?? 0}
                                    </span>
                                  </div>

                                  {/* Player 2 Row */}
                                  <div
                                    className={`flex items-center justify-between p-1.5 rounded-lg text-xs font-bold ${
                                      isP2Winner
                                        ? 'bg-primary/20 text-white font-extrabold'
                                        : 'text-slate-300'
                                    }`}
                                  >
                                    <span className="truncate">{p2 ? p2.nickname : '—'}</span>
                                    <span className="font-mono text-sm ml-2">
                                      {match.player2_legs_won ?? 0}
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

            {/* VIEW MODE: SPLIT (Active Boards + Upcoming Queue & Mini-Bracket) */}
            {viewMode === 'split' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full items-start">
                {/* Left 7 cols: Active Dartboards Tiles */}
                <div className="lg:col-span-7 flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-black text-white flex items-center gap-2">
                      <Radio className="w-4 h-4 text-rose-500 animate-pulse" />
                      {t('boardsTitle')}
                    </h2>
                    <span className="text-xs font-mono text-slate-400">
                      {t('activeBoards', { active: activeBoardsCount, total: boards.length })}
                    </span>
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
                          className={`p-4 rounded-2xl border transition-all flex flex-col justify-between min-h-[170px] shadow-md ${
                            isActive
                              ? 'bg-slate-900/95 border-primary/50 ring-1 ring-primary/40'
                              : 'bg-slate-950/60 border-slate-800/80 opacity-70'
                          }`}
                        >
                          <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
                            <span className="font-black text-sm text-white">
                              {t('board', { number: board.board_number })}
                            </span>
                            <Badge
                              variant="outline"
                              className={`text-[9px] font-bold uppercase ${
                                isActive
                                  ? 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                                  : 'bg-slate-900 text-slate-400 border-slate-800'
                              }`}
                            >
                              {isActive ? t('boardLive') : t('boardIdle')}
                            </Badge>
                          </div>

                          {isActive && match ? (
                            <div className="flex flex-col py-2 gap-2">
                              <span className="text-[10px] font-bold text-slate-400 uppercase">
                                {getRoundTitle(match.round, maxRound)}
                              </span>

                              <div className="flex items-center justify-between gap-2">
                                <div className="flex-1 min-w-0 p-1.5 rounded-lg bg-slate-950/80 border border-slate-800 flex items-center justify-between">
                                  <span className="font-extrabold text-sm truncate text-white">
                                    {p1?.nickname || 'P1'}
                                  </span>
                                  <span className="font-mono font-black text-xl text-emerald-400 ml-1">
                                    {match.player1_legs_won ?? 0}
                                  </span>
                                </div>
                                <span className="text-[10px] font-bold text-slate-500">VS</span>
                                <div className="flex-1 min-w-0 p-1.5 rounded-lg bg-slate-950/80 border border-slate-800 flex items-center justify-between">
                                  <span className="font-extrabold text-sm truncate text-white">
                                    {p2?.nickname || 'P2'}
                                  </span>
                                  <span className="font-mono font-black text-xl text-emerald-400 ml-1">
                                    {match.player2_legs_won ?? 0}
                                  </span>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="py-4 text-center text-xs text-slate-500">
                              {t('boardWaiting')}
                            </div>
                          )}

                          <div className="text-[10px] text-slate-500 font-mono flex items-center justify-between pt-1 border-t border-slate-800/40">
                            <span>{t('firstToLegs', { count: tournament.legs_to_win })}</span>
                            <span>{tournament.game_mode}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Right 5 cols: Upcoming Match Queue & Live Mobile Join QR */}
                <div className="lg:col-span-5 flex flex-col gap-4">
                  {/* Next Up Queue */}
                  <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-extrabold text-white flex items-center gap-2">
                        <Flame className="w-4 h-4 text-amber-500" />
                        {t('upcomingMatches')}
                      </span>
                      <Badge variant="outline" className="font-mono text-[10px] text-amber-400 border-amber-500/30">
                        {queuedMatches.length} w kolejce
                      </Badge>
                    </div>

                    {queuedMatches.length === 0 ? (
                      <p className="text-xs text-slate-500 py-3 text-center">
                        {t('noUpcoming')}
                      </p>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {queuedMatches.slice(0, 4).map((qMatch) => {
                          const qP1 = qMatch.player1_id ? playerMap.get(qMatch.player1_id) : null;
                          const qP2 = qMatch.player2_id ? playerMap.get(qMatch.player2_id) : null;

                          return (
                            <div
                              key={qMatch.id}
                              className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono text-[10px] text-slate-500">
                                  #{qMatch.match_order}
                                </span>
                                <span className="font-bold truncate text-white">
                                  {qP1?.nickname || 'P1'}
                                </span>
                                <span className="text-[10px] text-slate-500 font-bold">vs</span>
                                <span className="font-bold truncate text-white">
                                  {qP2?.nickname || 'P2'}
                                </span>
                              </div>
                              <span className="text-[10px] text-amber-400/90 font-semibold shrink-0">
                                {t('nextUp')}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* QR Card for pub players */}
                  <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 flex items-center gap-4">
                    <div className="p-2 bg-white rounded-xl shrink-0">
                      <QRCodeSVG value={joinUrl} size={84} level="M" />
                    </div>
                    <div className="flex flex-col gap-1 min-w-0">
                      <span className="text-xs font-black uppercase tracking-wider text-primary">
                        {t('scanToFollow')}
                      </span>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        Zeskanuj kod telefonem, aby sprawdzać wyniki na żywo przy tarczy.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* VIEW MODE: QUEUE FOCUS */}
            {viewMode === 'queue' && (
              <div className="max-w-4xl mx-auto w-full flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-black text-white flex items-center gap-2">
                    <Flame className="w-5 h-5 text-amber-500" />
                    {t('upcomingMatches')}
                  </h2>
                  <Badge variant="outline" className="font-mono text-xs text-amber-400 border-amber-500/40">
                    {queuedMatches.length} gotowych meczów
                  </Badge>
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
                          <div className="flex items-center justify-between text-xs text-slate-400">
                            <span>{getRoundTitle(m.round, maxRound)}</span>
                            <span className="font-mono">Mecz #{m.match_order}</span>
                          </div>

                          <div className="flex items-center justify-between gap-3 text-lg font-black text-white">
                            <span className="truncate flex-1 text-right">{p1?.nickname || 'P1'}</span>
                            <span className="text-xs text-slate-500 uppercase px-2">VS</span>
                            <span className="truncate flex-1 text-left">{p2?.nickname || 'P2'}</span>
                          </div>

                          <div className="pt-2 border-t border-slate-800/60 flex items-center justify-between text-[11px] text-amber-400 font-medium">
                            <span>Oczekuje na wolną tarczę</span>
                            <ArrowRight className="w-3.5 h-3.5" />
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
            <div className="w-20 h-20 rounded-3xl bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-amber-300 shadow-2xl shadow-amber-500/30 animate-bounce">
              <Crown className="w-10 h-10" />
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-black tracking-widest text-amber-400 uppercase">
                {t('champion')}
              </span>
              <h2 className="text-4xl sm:text-6xl font-black text-white tracking-tight">
                {championPlayer ? championPlayer.nickname : 'Mistrz Turnieju'}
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
          BOTTOM SPONSOR / PROMO TICKER (Cycling Venue Banner Ads)
      ========================================================================= */}
      <footer className="border-t border-slate-800/80 bg-slate-950/90 px-6 py-3 flex items-center justify-between gap-4 shrink-0 z-30">
        {/* Left: Sponsor / Venue Banner Content */}
        <div className="flex items-center gap-3 min-w-0">
          <Badge variant="outline" className="text-[10px] font-bold uppercase tracking-wider text-slate-400 border-slate-800 shrink-0">
            {t('sponsor')}
          </Badge>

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
              <span className="text-[11px] text-slate-400 hidden sm:inline truncate">
                • {t('defaultSponsorSubtext')}
              </span>
            </div>
          )}
        </div>

        {/* Right: Quick Join Slug link */}
        <div className="flex items-center gap-2 text-xs font-mono text-slate-400 shrink-0">
          <span className="hidden sm:inline">Kod:</span>
          <span className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-white font-bold">
            {tournament.public_slug}
          </span>
        </div>
      </footer>
    </div>
  );
}
