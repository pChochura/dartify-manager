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
import { startTournamentAction } from '../actions';
import { 
  ArrowLeft, 
  Tv, 
  Users, 
  Play, 
  Target, 
  Layers, 
  Flame, 
  CheckCircle2, 
  Clock,
  Settings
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

  // Fetch registered players
  const { data: players } = await supabase
    .from('players')
    .select('*')
    .eq('tournament_id', id)
    .order('created_at', { ascending: true });

  // Fetch venue boards
  const { data: boards } = await supabase
    .from('boards')
    .select('*')
    .eq('tournament_id', id)
    .order('board_number', { ascending: true });

  const playersList = players || [];
  const boardsList = boards || [];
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
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 flex flex-col gap-8">
        {/* Header Summary Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 p-8 rounded-2xl border border-border/70 bg-card/60 backdrop-blur-sm">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-3">
              <span className={`text-[11px] uppercase font-bold tracking-wider px-3 py-1 rounded-full border ${
                tournament.status === 'open'
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                  : tournament.status === 'in_progress'
                  ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                  : 'bg-muted text-muted-foreground border-border'
              }`}>
                {tournament.status === 'open'
                  ? t('status.open')
                  : tournament.status === 'in_progress'
                  ? t('status.in_progress')
                  : tournament.status === 'completed'
                  ? t('status.completed')
                  : tournament.status}
              </span>
              <span className="text-xs font-mono text-muted-foreground">
                Slug: {tournament.public_slug}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {tournament.name}
            </h1>
          </div>

          {isOpen && (
            <div className="flex items-center gap-3 shrink-0 flex-wrap">
              <Button
                asChild
                variant="outline"
                size="lg"
                className="w-full sm:w-auto rounded-xl px-5 font-semibold gap-2 border-border/80"
              >
                <Link href={`/dashboard/tournaments/${tournament.id}/edit`}>
                  <Settings className="w-4 h-4 text-muted-foreground" />
                  <span>{t('editBtn')}</span>
                </Link>
              </Button>

              <form action={async () => {
                'use server';
                await startTournamentAction(tournament.id);
              }}>
                <Button
                  type="submit"
                  size="lg"
                  className="w-full sm:w-auto rounded-xl px-6 font-semibold shadow-md shadow-primary/20 gap-2 shrink-0"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {t('startTournament')}
                </Button>
              </form>
            </div>
          )}
        </div>

        {/* 2-Column Layout: Setup Details & Live QR Code */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Config, Boards & Players Lobby (7 cols) */}
          <div className="lg:col-span-7 flex flex-col gap-8">
            {/* Tournament Parameters Card */}
            <Card className="border border-border/70 bg-card/60 backdrop-blur-sm">
              <CardHeader className="p-6 pb-4">
                <CardTitle className="text-lg font-bold">
                  {t('overview')}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 pt-0">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div className="p-3.5 rounded-xl bg-muted/30 border border-border/50 flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-primary" />
                      {t('gameModeLabel')}
                    </span>
                    <span className="font-semibold text-sm">
                      {getModeLabel(tournament.game_mode)}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-muted/30 border border-border/50 flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-primary" />
                      {t('bracketTypeLabel')}
                    </span>
                    <span className="font-semibold text-sm truncate">
                      {getBracketLabel(tournament.bracket_type)}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-muted/30 border border-border/50 flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5 text-amber-500" />
                      {t('matchLength')}
                    </span>
                    <span className="font-semibold text-sm">
                      {t('firstToLegs', { count: tournament.legs_to_win })}
                    </span>
                  </div>
                </div>

                <div className="mt-4">
                  <BracketPreview playerCount={tournament.max_players} />
                </div>
              </CardContent>
            </Card>

            {/* Venue Physical Boards */}
            <Card className="border border-border/70 bg-card/60 backdrop-blur-sm">
              <CardHeader className="p-6 pb-4 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-lg font-bold">
                    {t('boardsListTitle', { count: boardsList.length })}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {t('boardsListSubtitle')}
                  </CardDescription>
                </div>
                <Badge variant="outline" className="font-mono text-xs">
                  {t('boardsActiveBadge', { count: boardsList.length })}
                </Badge>
              </CardHeader>
              <CardContent className="p-6 pt-0">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {boardsList.map((board) => (
                    <div
                      key={board.id}
                      className="p-3 rounded-xl border border-border/60 bg-muted/20 flex flex-col items-center text-center gap-1.5"
                    >
                      <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center font-bold text-xs text-primary">
                        #{board.board_number}
                      </div>
                      <span className="text-xs font-semibold">
                        {t('boardNumber', { number: board.board_number })}
                      </span>
                      <span className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md ${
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

            {/* Players Waiting Lobby */}
            <Card className="border border-border/70 bg-card/60 backdrop-blur-sm">
              <CardHeader className="p-6 pb-4 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-lg font-bold flex items-center gap-2">
                    <Users className="w-5 h-5 text-emerald-400" />
                    <span>{t('waitingLobby')}</span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {t('waitingLobbySubtitle')}
                  </CardDescription>
                </div>
                <Badge variant="outline" className="font-mono text-xs px-2.5 py-0.5">
                  {playersList.length} / {tournament.max_players}
                </Badge>
              </CardHeader>

              <CardContent className="p-6 pt-0">
                {playersList.length === 0 ? (
                  <div className="p-8 border border-dashed border-border/70 rounded-xl bg-card/20 text-center flex flex-col items-center gap-2">
                    <Clock className="w-8 h-8 text-muted-foreground/60" />
                    <p className="text-xs text-muted-foreground max-w-sm leading-relaxed">
                      {t('noPlayersYet')}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {playersList.map((player, index) => (
                      <div
                        key={player.id}
                        className="p-3 rounded-xl border border-border/60 bg-muted/20 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold text-xs flex items-center justify-center">
                            #{index + 1}
                          </div>
                          <span className="font-semibold text-sm">
                            {player.nickname}
                          </span>
                        </div>
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Live QR Code & Poster Generator (5 cols) */}
          <div className="lg:col-span-5 sticky top-24">
            <TournamentQRCodeCard
              slug={tournament.public_slug}
              tournamentName={tournament.name}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
