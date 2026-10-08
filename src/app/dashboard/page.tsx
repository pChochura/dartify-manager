import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { signOutAction } from '@/app/auth/actions';
import { getTranslations } from 'next-intl/server';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { AppFrame, AppHeader, PageContainer, PageHeading } from '@/components/AppLayout';
import { EmptyState } from '@/components/EmptyState';
import { getTournamentStatusTone, StatusBadge } from '@/components/StatusBadge';
import { TournamentCard } from '@/components/TournamentCard';
import { 
  Trophy, 
  LogOut, 
  Plus, 
  Tv, 
  Users, 
} from 'lucide-react';

export default async function DashboardPage() {
  const t = await getTranslations('Dashboard');
  const tNav = await getTranslations('Nav');
  const tTourn = await getTranslations('Tournament');

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login');
  }

  // Fetch organizer profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  // Fetch organizer's tournaments
  const { data: tournaments } = await supabase
    .from('tournaments')
    .select('*')
    .eq('organizer_id', user.id)
    .order('created_at', { ascending: false });

  const getModeLabel = (mode: string) => {
    switch (mode) {
      case '501': return tTourn('modes.501');
      case '301': return tTourn('modes.301');
      case '701': return tTourn('modes.701');
      case 'cricket': return tTourn('modes.cricket');
      default: return mode;
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'open': return tTourn('status.open');
      case 'in_progress': return tTourn('status.in_progress');
      case 'completed': return tTourn('status.completed');
      default: return status;
    }
  };

  return (
    <AppFrame>
      <AppHeader context={tNav('organizerConsole')}>
        <LanguageSwitcher />
        <Button asChild variant="outline" size="sm">
          <Link href="/tv" target="_blank">
            <Tv className="size-4" />
            <span className="hidden sm:inline">Dartify TV</span>
          </Link>
        </Button>
        <form action={signOutAction}>
          <Button type="submit" variant="ghost" size="sm" aria-label={tNav('signOut')}>
            <LogOut className="size-4" />
            <span className="hidden sm:inline">{tNav('signOut')}</span>
          </Button>
        </form>
      </AppHeader>

      {/* Main Content */}
      <PageContainer className="gap-8">
        <PageHeading
          eyebrow={profile?.full_name || user.email}
          title={`${t('welcome')}, ${profile?.full_name || user.email?.split('@')[0]}`}
          description={t('subtitle')}
          actions={
            <Button asChild>
              <Link href="/dashboard/tournaments/new">
                <Plus className="size-4" />
                <span>{t('createTournament')}</span>
              </Link>
            </Button>
          }
        />

        {/* Quick KPI Metrics Strip */}
        {tournaments && tournaments.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="p-4 rounded-2xl border border-border/60 bg-card/40 backdrop-blur-xs flex flex-col gap-1">
              <span className="text-xs font-medium text-muted-foreground">{tTourn('status.in_progress')}</span>
              <span className="text-2xl font-bold font-mono tracking-tight text-foreground">
                {tournaments.filter(t => t.status === 'in_progress').length}
              </span>
            </div>

            <div className="p-4 rounded-2xl border border-border/60 bg-card/40 backdrop-blur-xs flex flex-col gap-1">
              <span className="text-xs font-medium text-muted-foreground">{tTourn('status.open')}</span>
              <span className="text-2xl font-bold font-mono tracking-tight text-foreground">
                {tournaments.filter(t => t.status === 'open').length}
              </span>
            </div>

            <div className="p-4 rounded-2xl border border-border/60 bg-card/40 backdrop-blur-xs flex flex-col gap-1">
              <span className="text-xs font-medium text-muted-foreground">{t('boards')}</span>
              <span className="text-2xl font-bold font-mono tracking-tight">
                {tournaments.reduce((acc, curr) => acc + (curr.boards_count || 0), 0)}
              </span>
            </div>
          </div>
        )}

        {/* Tournaments List Section */}
        <div className="flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" />
              <span>{t('yourTournaments')}</span>
            </h2>
            <span className="text-sm tabular-nums text-muted-foreground">
              {tournaments?.length || 0} {t('total')}
            </span>
          </div>

          {!tournaments || tournaments.length === 0 ? (
            /* Clean Empty State */
            <EmptyState
              icon={<Trophy className="size-6" />}
              title={t('noTournamentsTitle')}
              description={t('noTournamentsDesc')}
              action={
                <Button asChild>
                  <Link href="/dashboard/tournaments/new">
                    <Plus className="size-4" />
                    <span>{t('createFirst')}</span>
                  </Link>
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {tournaments.map((tournament) => (
                <TournamentCard
                  key={tournament.id}
                  title={tournament.name}
                  status={
                    <StatusBadge
                      tone={getTournamentStatusTone(tournament.status)}
                      live={tournament.status === 'in_progress'}
                    >
                      {getStatusLabel(tournament.status)}
                    </StatusBadge>
                  }
                  metadata={
                    <>
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="size-3.5" />
                        {t('max')} {tournament.max_players}
                      </span>
                      <span>{getModeLabel(tournament.game_mode)}</span>
                      <span>{tournament.boards_count} {t('boards')}</span>
                    </>
                  }
                  actions={
                    <>
                      <Button asChild size="sm">
                        <Link href={`/dashboard/tournaments/${tournament.id}`}>
                          {t('manageBracket')}
                        </Link>
                      </Button>
                      <Button asChild size="icon" variant="outline" aria-label={tTourn('tvView')}>
                        <Link href={`/tv/${tournament.id}`} target="_blank">
                          <Tv className="size-4" />
                        </Link>
                      </Button>
                    </>
                  }
                />
              ))}
            </div>
          )}
        </div>
      </PageContainer>
    </AppFrame>
  );
}
