import { createClient } from '@/lib/supabase/server';
import { listJoinableTournaments } from '@/infrastructure/supabase/read-models/listing-views';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { AppFrame, AppHeader, BrandLink, PageContainer, PageHeading } from '@/components/AppLayout';
import { EmptyState } from '@/components/EmptyState';
import { getTournamentStatusTone, StatusBadge } from '@/components/StatusBadge';
import { TournamentCard } from '@/components/TournamentCard';
import { 
  QrCode, 
  Target, 
  Users, 
  Layers, 
  ArrowRight, 
  Home
} from 'lucide-react';
import { JoinHubSearchForm } from './JoinHubSearchForm';

export default async function JoinHubPage() {
  const t = await getTranslations('PlayerJoin');
  const tCommon = await getTranslations('Common');
  const tTourn = await getTranslations('Tournament');

  const supabase = createClient();

  const tournaments = await listJoinableTournaments(supabase);

  return (
    <AppFrame className="overflow-x-hidden">
      <AppHeader brand={<BrandLink label={tCommon('appName')} icon={<QrCode className="size-4" />} />} context={t('pageTitle')}>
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
        {/* Hero banner */}
        <PageHeading
          title={`${t('welcome')} ${t('pubTournament')}`}
          description={t('nicknameHelp')}
          actions={
            <JoinHubSearchForm
              placeholder={t('slugPlaceholderExample')}
              submitText={t('joinBtn')}
            />
          }
        />

        {/* Available Tournaments Grid */}
        <section className="flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Target className="w-4 h-4 text-primary" />
              <span>{t('availableTournaments')}</span>
            </h3>
          </div>

          {!tournaments || tournaments.length === 0 ? (
            <EmptyState
              icon={<QrCode className="size-6" />}
              title={t('noActiveLobbiesTitle')}
              description={t('noActiveLobbiesDescription')}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {tournaments.map((tourn) => {
                const playerCount = (tourn.players as unknown as { count: number }[])?.[0]?.count || 0;
                const isOpen = tourn.status === 'open';

                return (
                  <TournamentCard
                    key={tourn.id}
                    title={tourn.name}
                    status={
                      <StatusBadge tone={getTournamentStatusTone(tourn.status)} live={!isOpen}>
                        {isOpen ? tTourn('status.open') : tTourn('status.in_progress')}
                      </StatusBadge>
                    }
                    identifier={`/${tourn.public_slug}`}
                    metadata={
                      <>
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="size-3.5" />
                          {t('livePlayersCount', { count: playerCount, max: tourn.max_players })}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Layers className="size-3.5" />
                          {t('boards', { count: tourn.boards_count })}
                        </span>
                        <span>{t('formatDoubleOut', { mode: tourn.game_mode })}</span>
                      </>
                    }
                    actions={
                      <>
                        <span className="text-xs text-muted-foreground font-mono">
                          {tTourn('firstToLegs', { count: tourn.legs_to_win })}
                        </span>
                        <Button asChild size="sm" className="h-9 rounded-xl gap-1.5 font-bold text-xs px-4 bg-primary hover:bg-primary/90 text-white shadow-sm">
                          <Link href={`/join/${tourn.public_slug}`}>
                            <span>{t('joinBtn')}</span>
                            <ArrowRight className="size-3.5 rtl:-scale-x-100" />
                          </Link>
                        </Button>
                      </>
                    }
                  />
                );
              })}
            </div>
          )}
        </section>
      </PageContainer>

    </AppFrame>
  );
}
