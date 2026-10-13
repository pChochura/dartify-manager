import { createClient } from '@/lib/supabase/server';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { TournamentQRCodeCard } from '@/features/sharing/TournamentQRCodeCard';
import { BracketPreview } from '@/components/BracketPreview';
import { ManualPlayerManager } from '@/features/roster-manager/ManualPlayerManager';
import { TournamentStatusControls } from '@/features/tournament-lifecycle/TournamentStatusControls';
import { TournamentBracket } from '@/features/tournament-bracket/TournamentBracket';
import { BoardMonitor } from '@/features/board-monitor/BoardMonitor';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
import { getTournamentStatusTone, StatusBadge } from '@/components/StatusBadge';
import { findTournamentById, loadTournamentLiveData } from '@/infrastructure/supabase/read-models/tournament-views';
import { createDefaultTournamentPhases, parseTournamentPhases, type TournamentPhaseFormat } from '@/domain/tournament/phases';
import { parseRegistrationFieldsJson } from '@/domain/tournament/registration-fields';
import { 
  ArrowLeft, 
  Tv, 
  Target, 
  Layers, 
  Flame,
  Globe,
  Lock
} from 'lucide-react';
import { TournamentPasswordTile } from '@/components/TournamentPasswordTile';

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

  const tournament = await findTournamentById(supabase, id);
  if (!tournament) {
    notFound();
  }

  const { players: playersList, boards: boardsList, matches: matchesList } = await loadTournamentLiveData(
    supabase,
    tournament
  );
  const isOpen = tournament.status === 'open';
  const tournamentPhases = parseTournamentPhases(tournament.phases);
  const configuredPhases = tournamentPhases.length
    ? tournamentPhases
    : createDefaultTournamentPhases(
      isOpen ? tournament.bracket_type as TournamentPhaseFormat : 'single_elimination',
      tournament.max_players
    );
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
    <AppFrame>
      <AppHeader context={tournament.name}>
        <Button asChild variant="ghost" size="sm">
          <Link href="/dashboard">
            <ArrowLeft className="size-4" />
            <span className="hidden sm:inline">{t('backToDashboard')}</span>
          </Link>
        </Button>
        <LanguageSwitcher />
        <Button asChild variant="outline" size="sm">
          <Link href={`/tv/${tournament.id}`} target="_blank">
            <Tv className="size-4" />
            <span className="hidden sm:inline">{t('tvView')}</span>
          </Link>
        </Button>
      </AppHeader>

      {/* Main Content */}
      <PageContainer className="gap-8 py-8 md:py-10">
        {/* Header Command Bar */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                tone={getTournamentStatusTone(tournament.status)}
                live={tournament.status === 'in_progress'}
              >
                {tournament.status === 'open'
                  ? t('status.open')
                  : tournament.status === 'in_progress'
                  ? t('status.in_progress')
                  : tournament.status === 'completed'
                  ? t('status.completed')
                  : tournament.status}
              </StatusBadge>
              <span className="font-mono text-xs text-muted-foreground">/{tournament.public_slug}</span>
              {tournament.is_private && (
                <Badge variant="outline" className="text-xs border-amber-500/30 bg-amber-500/10 text-amber-400 gap-1 rounded-lg">
                  <Lock className="size-3" />
                  <span>{t('visibilityPrivate')}</span>
                </Badge>
              )}
            </div>
            <h1 className="break-words text-2xl font-bold tracking-tight sm:text-3xl">{tournament.name}</h1>
          </div>
          <TournamentStatusControls
            tournamentId={tournament.id}
            tournamentName={tournament.name}
            status={tournament.status}
            playerCount={playersList.length}
            players={playersList}
          />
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
              phases={configuredPhases}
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
              <Card className="border border-border/70 bg-card/25 backdrop-blur-[2px] rounded-3xl shadow-sm">
                <CardHeader className="p-6 pb-4">
                  <CardTitle className="text-base font-bold flex items-center gap-2">
                    <Target className="w-4 h-4 text-primary" />
                    <span>{t('overview')}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6 pt-0 flex flex-col gap-6">
                  <div className={`grid grid-cols-1 sm:grid-cols-2 ${tournament.password ? 'xl:grid-cols-3' : 'xl:grid-cols-4'} gap-3`}>
                    <div className="p-3.5 rounded-2xl bg-muted/20 border border-border/40 flex flex-col justify-between gap-1.5 min-h-[76px]">
                      <span className="text-[11px] text-muted-foreground font-medium flex items-center gap-1.5 min-w-0">
                        <Target className="size-3.5 text-primary shrink-0" />
                        <span className="truncate">{t('gameModeLabel')}</span>
                      </span>
                      <span className="font-bold text-sm leading-snug">
                        {getModeLabel(tournament.game_mode)}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-muted/20 border border-border/40 flex flex-col justify-between gap-1.5 min-h-[76px]">
                      <span className="text-[11px] text-muted-foreground font-medium flex items-center gap-1.5 min-w-0">
                        <Layers className="size-3.5 text-primary shrink-0" />
                        <span className="truncate">{t('bracketTypeLabel')}</span>
                      </span>
                      <span className="font-bold text-sm leading-snug">
                        {getBracketLabel(tournament.bracket_type)}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-muted/20 border border-border/40 flex flex-col justify-between gap-1.5 min-h-[76px]">
                      <span className="text-[11px] text-muted-foreground font-medium flex items-center gap-1.5 min-w-0">
                        <Flame className="size-3.5 text-amber-500 shrink-0" />
                        <span className="truncate">{t('matchLength')}</span>
                      </span>
                      <span className="font-bold text-sm leading-snug">
                        {t('firstToLegs', { count: tournament.legs_to_win })}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-muted/20 border border-border/40 flex flex-col justify-between gap-1.5 min-h-[76px]">
                      <span className="text-[11px] text-muted-foreground font-medium flex items-center gap-1.5 min-w-0">
                        {tournament.is_private ? (
                          <Lock className="size-3.5 text-amber-400 shrink-0" />
                        ) : (
                          <Globe className="size-3.5 text-emerald-400 shrink-0" />
                        )}
                        <span className="truncate">{t('visibilityLabel')}</span>
                      </span>
                      <span className="font-bold text-sm leading-snug">
                        {tournament.is_private ? t('visibilityPrivate') : t('visibilityPublic')}
                      </span>
                    </div>

                    {tournament.password && (
                      <TournamentPasswordTile
                        password={tournament.password}
                        label={t('tournamentPassword')}
                        copyLabel={t('copyPassword')}
                        copiedLabel={t('passwordCopied')}
                        className="sm:col-span-2 xl:col-span-2"
                      />
                    )}
                  </div>

                  <div className="flex flex-col gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{t('phases.title')}</h3>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {configuredPhases.map((phase, index) => (
                        <div key={`${phase.name}-${index}`} className="rounded-xl border border-border/50 bg-background/50 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-semibold">{phase.name}</span>
                            <span className="shrink-0 text-[10px] font-semibold text-primary">
                              {t(`brackets.${phase.format}`)}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                            <span>{getModeLabel(phase.gameMode || tournament.game_mode)}</span>
                            <span>{t('firstToLegs', { count: phase.legsToWin ?? tournament.legs_to_win })}</span>
                            {phase.format === 'groups' ? (
                              <span>{t('phases.groupsSummary', {
                                groups: phase.groupCount,
                                qualifiers: phase.qualifiersPerGroup,
                              })}</span>
                            ) : phase.format === 'round_robin' ? (
                              <span>{t('phases.groupsSummary', {
                                groups: 1,
                                qualifiers: phase.qualifiersPerGroup,
                              })}</span>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <BracketPreview playerCount={tournament.max_players} />
                </CardContent>
              </Card>

              {/* Venue Physical Boards */}
              <Card className="border border-border/70 bg-card/25 backdrop-blur-[2px] rounded-3xl shadow-sm">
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
                        <StatusBadge
                          tone={board.status === 'active' ? 'positive' : 'neutral'}
                          className="px-2 py-0.5 text-[10px] uppercase"
                        >
                          {getBoardStatusLabel(board.status)}
                        </StatusBadge>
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
                registrationFields={parseRegistrationFieldsJson(tournament.registration_fields)}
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
      </PageContainer>
    </AppFrame>
  );
}
