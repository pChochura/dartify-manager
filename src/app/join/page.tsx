import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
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

  // Fetch open and in_progress tournaments
  const { data: tournaments } = await supabase
    .from('tournaments')
    .select('*, players(count)')
    .in('status', ['open', 'in_progress'])
    .order('created_at', { ascending: false })
    .limit(16);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-between overflow-x-hidden font-sans antialiased relative">
      {/* Top Header */}
      <header className="border-b border-border/70 bg-card/60 backdrop-blur-md px-6 py-4 flex items-center justify-between gap-4 sticky top-0 z-30">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-xs group-hover:scale-105 transition-transform">
            <QrCode className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-sm font-black tracking-widest text-primary uppercase leading-tight">
              {tCommon('appName')}
            </h1>
            <p className="text-xs text-muted-foreground font-medium">
              {t('pageTitle')}
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          <LanguageSwitcher />
          <Button asChild variant="outline" size="sm" className="rounded-xl border-border/70 hover:bg-muted/40">
            <Link href="/" className="flex items-center gap-2">
              <Home className="w-4 h-4 text-muted-foreground" />
              <span className="hidden sm:inline text-xs">{tCommon('back')}</span>
            </Link>
          </Button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-6xl w-full mx-auto px-6 py-10 flex-1 flex flex-col gap-8">
        {/* Hero banner */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-6 border-b border-border/60">
          <div>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              {t('welcome')} {t('pubTournament')}
            </h2>
            <p className="text-muted-foreground text-sm sm:text-base mt-1.5 max-w-xl">
              {t('nicknameHelp')}
            </p>
          </div>

          {/* Quick jump to Slug form */}
          <div className="w-full md:w-auto">
            <JoinHubSearchForm
              placeholder="e.g. pub-championship-4"
              submitText={t('joinBtn')}
            />
          </div>
        </div>

        {/* Available Tournaments Grid */}
        <section className="flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Target className="w-4 h-4 text-emerald-400" />
              <span>Available Tournaments</span>
            </h3>
          </div>

          {!tournaments || tournaments.length === 0 ? (
            <div className="p-12 rounded-3xl border border-dashed border-border/80 text-center flex flex-col items-center justify-center gap-3 text-muted-foreground bg-card/20">
              <QrCode className="w-10 h-10 text-muted-foreground/40" />
              <span className="font-semibold text-base text-foreground">
                No active registration lobbies
              </span>
              <p className="text-xs max-w-sm text-muted-foreground leading-relaxed">
                Ask your tournament director for the QR code or URL slug to check in.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {tournaments.map((tourn) => {
                const playerCount = (tourn.players as unknown as { count: number }[])?.[0]?.count || 0;
                const isOpen = tourn.status === 'open';

                return (
                  <Card
                    key={tourn.id}
                    className="group border border-border/70 hover:border-primary/50 transition-all duration-200 bg-card/50 hover:bg-card/80 backdrop-blur-sm flex flex-col justify-between rounded-3xl shadow-xs hover:shadow-lg hover:shadow-primary/5"
                  >
                    <CardHeader className="p-6 pb-3 gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <Badge
                          variant="outline"
                          className={
                            isOpen
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400 font-semibold'
                              : 'border-sky-500/30 bg-sky-500/10 text-sky-400 font-semibold'
                          }
                        >
                          {isOpen ? (
                            <span className="flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                              Open Registration
                            </span>
                          ) : (
                            <span className="flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
                              In Progress
                            </span>
                          )}
                        </Badge>

                        <span className="text-xs font-mono font-bold text-muted-foreground">
                          /{tourn.public_slug}
                        </span>
                      </div>

                      <CardTitle className="text-lg font-bold tracking-tight truncate group-hover:text-primary transition-colors">
                        {tourn.name}
                      </CardTitle>

                      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" />
                          <span>
                            {playerCount} / {tourn.max_players} players
                          </span>
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Layers className="w-3.5 h-3.5" />
                          <span>{tourn.boards_count} boards</span>
                        </span>
                        <span>•</span>
                        <span>{tourn.game_mode} DO</span>
                      </div>
                    </CardHeader>

                    <CardFooter className="p-6 pt-2 border-t border-border/40 flex items-center justify-between mt-2">
                      <span className="text-xs text-muted-foreground">
                        {tTourn('firstToLegs', { count: tourn.legs_to_win })}
                      </span>
                      <Button asChild size="sm" className="rounded-xl gap-1.5 font-semibold text-xs px-4">
                        <Link href={`/join/${tourn.public_slug}`}>
                          <span>{t('joinBtn')}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </Button>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/40 py-6 mt-10">
        <div className="max-w-6xl mx-auto px-6 text-center text-xs text-muted-foreground/70">
          Dartify Tournament Platform • Real-time Player Check-In
        </div>
      </footer>
    </div>
  );
}
