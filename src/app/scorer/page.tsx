import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { AppFrame, AppHeader, BrandLink, PageContainer, PageHeading } from '@/components/AppLayout';
import { EmptyState } from '@/components/EmptyState';
import { StatusBadge } from '@/components/StatusBadge';
import { TournamentCard } from '@/components/TournamentCard';
import { 
  Smartphone, 
  Swords, 
  ArrowRight, 
  Home,
  Target
} from 'lucide-react';

export default async function ScorerHubPage() {
  const t = await getTranslations('Home.modules');
  const tCommon = await getTranslations('Common');
  const tTourn = await getTranslations('Tournament');

  const supabase = createClient();

  // Fetch in-progress tournaments where matches are currently being scored
  const { data: tournaments } = await supabase
    .from('tournaments')
    .select('*, boards(*), matches(*)')
    .eq('status', 'in_progress')
    .order('created_at', { ascending: false });

  // Fetch all players for active matches
  const { data: players } = await supabase.from('players').select('*');
  const playerMap = new Map((players || []).map((p) => [p.id, p]));

  return (
    <AppFrame className="overflow-x-hidden">
      <AppHeader
        brand={<BrandLink label={tCommon('appName')} icon={<Smartphone className="size-4" />} />}
        context={t('scorerTitle')}
      >
        <LanguageSwitcher />
        <Button asChild variant="outline" size="sm">
          <Link href="/">
            <Home className="size-4" />
            <span className="hidden sm:inline">{tCommon('back')}</span>
          </Link>
        </Button>
      </AppHeader>

      {/* Main Content Area */}
      <PageContainer>
        <PageHeading title={t('scorerTitle')} description={t('scorerDesc')} />

        {/* In-Progress Tournaments Grid */}
        <section className="flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Swords className="w-4 h-4 text-rose-400" />
              <span>{t('scorerHubSectionTitle')}</span>
            </h3>
          </div>

          {!tournaments || tournaments.length === 0 ? (
            <EmptyState
              icon={<Smartphone className="size-6" />}
              title={t('scorerHubEmptyTitle')}
              description={t('scorerHubEmptyDesc')}
              action={
                <Button asChild>
                  <Link href="/dashboard">
                    {t('scorerHubEmptyBtn')}
                    <ArrowRight className="size-4" />
                  </Link>
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {tournaments.map((tourn) => {
                const activeMatches = (tourn.matches || []).filter(
                  (m) => (m.status === 'in_progress' || m.status === 'calling') && m.board_id !== null
                );
                const boardMap = new Map((tourn.boards || []).map((b) => [b.id, b]));

                return (
                  <TournamentCard
                    key={tourn.id}
                    title={tourn.name}
                    status={<StatusBadge tone="positive" live>{t('scorerHubLiveBadge')}</StatusBadge>}
                    identifier={`/${tourn.public_slug}`}
                    metadata={
                      <>
                        <span>{t('scorerHubBoards', { count: tourn.boards?.length || 0 })}</span>
                        <span>{t('scorerHubFormat', { mode: tourn.game_mode })}</span>
                      </>
                    }
                    actions={
                      <>
                        <span className="text-xs text-muted-foreground">
                          {tTourn('firstToLegs', { count: tourn.legs_to_win })}
                        </span>
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/dashboard/tournaments/${tourn.id}`}>
                            <span>{t('scorerHubConsoleBtn')}</span>
                            <ArrowRight className="size-4" />
                          </Link>
                        </Button>
                      </>
                    }
                  >
                    <div className="flex flex-col gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                        <Target className="w-3.5 h-3.5 text-rose-400" />
                        <span>{t('scorerHubActiveBoardsLabel')}</span>
                      </span>

                      {activeMatches.length === 0 ? (
                        <div className="rounded-xl border border-border bg-muted/30 p-3 text-center text-xs text-muted-foreground">
                          {t('scorerHubNoPending')}
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2">
                          {activeMatches.map((am) => {
                            const b = am.board_id ? boardMap.get(am.board_id) : null;
                            const p1 = am.player1_id ? playerMap.get(am.player1_id) : null;
                            const p2 = am.player2_id ? playerMap.get(am.player2_id) : null;

                            return (
                              <Link
                                key={am.id}
                                href={`/match/${am.id}`}
                                className="p-3 sm:p-3.5 rounded-2xl border border-rose-500/30 bg-rose-500/5 hover:bg-rose-500/15 hover:border-rose-500 transition-all flex items-center justify-between gap-3 group/match"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="w-8 h-8 rounded-xl bg-rose-500/20 text-rose-400 font-mono font-bold text-xs sm:text-sm flex items-center justify-center shrink-0">
                                    #{b ? b.board_number : '?'}
                                  </div>
                                  <div className="flex flex-col min-w-0">
                                    <span className="text-xs sm:text-sm font-bold truncate">
                                      {p1?.nickname || 'P1'} vs {p2?.nickname || 'P2'}
                                    </span>
                                    <span className="text-[11px] font-mono text-muted-foreground">
                                      {am.status === 'calling'
                                        ? t('scorerHubStatusCalling')
                                        : t('scorerHubStatusLeg', {
                                            leg: am.current_leg,
                                            p1: am.player1_legs_won,
                                            p2: am.player2_legs_won,
                                          })}
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-rose-400 shrink-0 group-hover/match:translate-x-0.5 transition-transform">
                                  <span>{t('scorerHubScoreBtn')}</span>
                                  <ArrowRight className="w-4 h-4" />
                                </div>
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </TournamentCard>
                );
              })}
            </div>
          )}
        </section>
      </PageContainer>

    </AppFrame>
  );
}
