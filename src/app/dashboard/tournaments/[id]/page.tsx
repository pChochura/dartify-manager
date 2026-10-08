import { createClient } from '@/lib/supabase/server';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { TournamentQRCodeCard } from '@/components/TournamentQRCodeCard';
import { BracketPreview } from '@/components/BracketPreview';
import { ManualPlayerManager } from '@/components/ManualPlayerManager';
import { TournamentStatusControls } from '@/components/TournamentStatusControls';
import { TournamentBracket } from '@/components/TournamentBracket';
import { BoardMonitor } from '@/components/BoardMonitor';
import { assignIdleBoardsToQueuedMatches } from '@/lib/tournament/engine';
import { 
  ArrowLeft, 
  Tv, 
  Target, 
  Layers, 
  Flame
} from 'lucide-react';

interface TournamentDetailPageProps {
  params: {
    id: string;
  };
}

export default async function TournamentDetailPage({ params }: TournamentDetailPageProps) {
  const { id } = params;
  const t = await getTranslations('Tournament');

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login');
  }

  // Fetch tournament
  const { data: tournament, error } = await supabase
    .from('tournaments')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !tournament) {
    notFound();
  }

  // If tournament is in progress, automatically assign any available idle boards to queued matches
  if (tournament.status === 'in_progress') {
    await assignIdleBoardsToQueuedMatches(supabase, id);
  }

  // Fetch registered players
  const { data: players } = await supabase
    .from('players')
    .select('*')
    .eq('tournament_id', id)
    .order('created_at', { ascending: true });

  // Fetch venue boards
  let { data: boards } = await supabase
    .from('boards')
    .select('*')
    .eq('tournament_id', id)
    .order('board_number', { ascending: true });

  // Self-heal: If boards were not provisioned yet, provision them on demand
  if ((!boards || boards.length === 0) && tournament.boards_count > 0) {
    const initialBoards = Array.from({ length: tournament.boards_count }, (_, i) => ({
      tournament_id: id,
      board_number: i + 1,
      status: 'idle',
    }));
    const { data: insertedBoards } = await supabase
      .from('boards')
      .insert(initialBoards)
      .select('*')
      .order('board_number', { ascending: true });
    if (insertedBoards && insertedBoards.length > 0) {
      boards = insertedBoards;
    }
  }

  // Fetch tournament matches
  const { data: matches } = await supabase
    .from('matches')
    .select('*')
    .eq('tournament_id', id)
    .order('round', { ascending: true })
    .order('match_order', { ascending: true });

  const playersList = players || [];
  const boardsList = boards || [];
  const matchesList = matches || [];
  const isOpen = tournament.status === 'open';

  const getModeLabel = (mode: string) => {
    switch (mode) {
      case '501': return t('modes.501');
      case '301': return t('modes.301');
      case '701': return t('modes.701');
      case 'cricket': return t('modes.cricket');
      default: return mode;
    }
  };

  const getBracketLabel = (bracket: string) => {
    switch (bracket) {
      case 'single_elimination': return t('brackets.single_elimination');
      case 'double_elimination': return t('brackets.double_elimination');
      case 'round_robin': return t('brackets.round_robin');
      case 'groups': return t('brackets.groups');
      default: return bracket;
    }
  };

  const getBoardStatusLabel = (status: string) => {
    switch (status) {
      case 'idle': return t('boardStatus.idle');
      case 'active': return t('boardStatus.active');
      case 'completed': return t('boardStatus.completed');
      default: return status;
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col antialiased">
      {/* Top Navbar */}
      <header className="border-b border-border/60 bg-background/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button asChild variant="ghost" size="sm" className="rounded-xl gap-2 text-xs text-muted-foreground hover:text-foreground">
              <Link href="/dashboard">
                <ArrowLeft className="w-4 h-4" />
                <span>{t('backToDashboard')}</span>
              </Link>
            </Button>
            <span className="text-muted-foreground/40 font-light">/</span>
            <span className="text-xs font-semibold truncate max-w-[200px] sm:max-w-xs">
              {tournament.name}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <LanguageSwitcher />

            <Button asChild variant="outline" size="sm" className="rounded-xl gap-1.5 text-xs">
              <Link href={`/tv/${tournament.id}`} target="_blank">
                <Tv className="w-3.5 h-3.5 text-sky-400" />
                <span className="hidden sm:inline">{t('tvView')}</span>
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8 md:py-10 flex flex-col gap-8">
        {/* Header Command Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 p-7 md:p-8 rounded-3xl border border-border/70 bg-card/50 backdrop-blur-md shadow-lg relative overflow-hidden">
          <div className="flex flex-col gap-2.5 z-10">
            <div className="flex items-center gap-3 flex-wrap">
              <span className={`text-[10px] uppercase font-extrabold tracking-wider px-3 py-1 rounded-full border flex items-center gap-1.5 ${
                tournament.status === 'open'
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                  : tournament.status === 'in_progress'
                  ? 'bg-amber-500/10 text-amber-400 border-amber-500/25'
                  : 'bg-muted text-muted-foreground border-border/50'
              }`}>
                {tournament.status === 'in_progress' && (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                )}
                {tournament.status === 'open'
                  ? t('status.open')
                  : tournament.status === 'in_progress'
                  ? t('status.in_progress')
                  : tournament.status === 'completed'
                  ? t('status.completed')
                  : tournament.status}
              </span>

              <span className="text-xs font-mono text-muted-foreground bg-muted/30 px-2.5 py-0.5 rounded-lg border border-border/40">
                /{tournament.public_slug}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {tournament.name}
            </h1>
          </div>

          <div className="z-10 shrink-0">
            <TournamentStatusControls
              tournamentId={tournament.id}
              tournamentName={tournament.name}
              status={tournament.status}
              playerCount={playersList.length}
            />
          </div>
        </div>

        {!isOpen ? (
          <div className="flex flex-col gap-10">
            {/* Live Dartboard Monitor */}
            <BoardMonitor
              tournamentId={tournament.id}
              tournamentName={tournament.name}
              initialBoards={boardsList}
              matches={matchesList}
              players={playersList}
              legsToWin={tournament.legs_to_win}
            />

            {/* Interactive Tournament Bracket */}
            <TournamentBracket
              tournamentId={tournament.id}
              tournamentStatus={tournament.status}
              legsToWin={tournament.legs_to_win}
              gameMode={tournament.game_mode}
              initialMatches={matchesList}
              players={playersList}
              boards={boardsList}
            />
          </div>
        ) : (
          /* 2-Column Layout: Setup Details & Live QR Code */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Config, Boards & Players Lobby (7 cols) */}
            <div className="lg:col-span-7 flex flex-col gap-8">
              {/* Tournament Parameters Card */}
              <Card className="border border-border/70 bg-card/50 backdrop-blur-sm rounded-3xl shadow-sm">
                <CardHeader className="p-6 pb-4">
                  <CardTitle className="text-base font-bold flex items-center gap-2">
                    <Target className="w-4 h-4 text-primary" />
                    <span>{t('overview')}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6 pt-0 flex flex-col gap-4">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-2xl bg-muted/20 border border-border/40 flex flex-col gap-1">
                      <span className="text-[11px] text-muted-foreground font-medium flex items-center gap-1.5">
                        <Target className="w-3.5 h-3.5 text-primary" />
                        {t('gameModeLabel')}
                      </span>
                      <span className="font-bold text-sm">
                        {getModeLabel(tournament.game_mode)}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-muted/20 border border-border/40 flex flex-col gap-1">
                      <span className="text-[11px] text-muted-foreground font-medium flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-primary" />
                        {t('bracketTypeLabel')}
                      </span>
                      <span className="font-bold text-sm truncate">
                        {getBracketLabel(tournament.bracket_type)}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-muted/20 border border-border/40 flex flex-col gap-1">
                      <span className="text-[11px] text-muted-foreground font-medium flex items-center gap-1.5">
                        <Flame className="w-3.5 h-3.5 text-amber-500" />
                        {t('matchLength')}
                      </span>
                      <span className="font-bold text-sm">
                        {t('firstToLegs', { count: tournament.legs_to_win })}
                      </span>
                    </div>
                  </div>

                  <BracketPreview playerCount={tournament.max_players} />
                </CardContent>
              </Card>

              {/* Venue Physical Boards */}
              <Card className="border border-border/70 bg-card/50 backdrop-blur-sm rounded-3xl shadow-sm">
                <CardHeader className="p-6 pb-4 flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-base font-bold">
                      {t('boardsListTitle', { count: boardsList.length })}
                    </CardTitle>
                    <CardDescription className="text-xs mt-0.5">
                      {t('boardsListSubtitle')}
                    </CardDescription>
                  </div>
                  <Badge variant="outline" className="font-mono text-xs rounded-lg border-border/70">
                    {t('boardsActiveBadge', { count: boardsList.length })}
                  </Badge>
                </CardHeader>
                <CardContent className="p-6 pt-0">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {boardsList.map((board) => (
                      <div
                        key={board.id}
                        className="p-3 rounded-2xl border border-border/60 bg-muted/20 flex flex-col items-center text-center gap-1.5 hover:border-border/90 transition-colors"
                      >
                        <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center font-black text-xs text-primary">
                          #{board.board_number}
                        </div>
                        <span className="text-xs font-semibold">
                          {t('boardNumber', { number: board.board_number })}
                        </span>
                        <span className={`text-[9px] uppercase font-extrabold tracking-wider px-2 py-0.5 rounded-md ${
                          board.status === 'active'
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            : 'bg-muted text-muted-foreground border border-border/40'
                        }`}>
                          {getBoardStatusLabel(board.status)}
                        </span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Players Waiting Lobby & Manual Management */}
              <ManualPlayerManager
                tournamentId={tournament.id}
                players={playersList}
                maxPlayers={tournament.max_players}
                isOpen={isOpen}
              />
            </div>

            {/* Right Column: Live QR Code & Poster Generator (5 cols) */}
            <div className="lg:col-span-5 sticky top-24">
              <TournamentQRCodeCard
                slug={tournament.public_slug}
                tournamentName={tournament.name}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
