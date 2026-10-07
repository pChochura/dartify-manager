import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { 
  Smartphone, 
  Swords, 
  ArrowRight, 
  Home
} from 'lucide-react';

export default async function ScorerHubPage() {
  const t = await getTranslations('Home.modules');
  const tCommon = await getTranslations('Common');
  const tTourn = await getTranslations('Tournament');

  const supabase = createClient();

  // Fetch in-progress tournaments where matches are currently being scored
  const { data: tournaments } = await supabase
    .from('tournaments')
    .select('*, boards(count), matches(count)')
    .eq('status', 'in_progress')
    .order('created_at', { ascending: false });

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-between overflow-x-hidden font-sans antialiased relative">
      {/* Top Header */}
      <header className="border-b border-border/70 bg-card/60 backdrop-blur-md px-6 py-4 flex items-center justify-between gap-4 sticky top-0 z-30">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 shadow-xs group-hover:scale-105 transition-transform">
            <Smartphone className="w-5 h-5 text-rose-400" />
          </div>
          <div>
            <h1 className="text-sm font-black tracking-widest text-primary uppercase leading-tight">
              {tCommon('appName')}
            </h1>
            <p className="text-xs text-muted-foreground font-medium">
              {t('scorerTitle')}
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
        <div className="pb-6 border-b border-border/60">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            {t('scorerTitle')}
          </h2>
          <p className="text-muted-foreground text-sm sm:text-base mt-1.5 max-w-xl">
            {t('scorerDesc')}
          </p>
        </div>

        {/* In-Progress Tournaments Grid */}
        <section className="flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Swords className="w-4 h-4 text-rose-400" />
              <span>Live Tournaments In Progress</span>
            </h3>
          </div>

          {!tournaments || tournaments.length === 0 ? (
            <div className="p-12 rounded-3xl border border-dashed border-border/80 text-center flex flex-col items-center justify-center gap-3 text-muted-foreground bg-card/20">
              <Smartphone className="w-10 h-10 text-muted-foreground/40" />
              <span className="font-semibold text-base text-foreground">
                No active matches in play right now
              </span>
              <p className="text-xs max-w-sm text-muted-foreground leading-relaxed">
                Start a tournament from the organizer dashboard to referee live board matches.
              </p>
              <Button asChild className="rounded-xl mt-2 font-semibold">
                <Link href="/dashboard">
                  Go to Organizer Console
                  <ArrowRight className="w-4 h-4 ml-1.5" />
                </Link>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {tournaments.map((tourn) => {
                return (
                  <Card
                    key={tourn.id}
                    className="group border border-border/70 hover:border-rose-500/50 transition-all duration-200 bg-card/50 hover:bg-card/80 backdrop-blur-sm flex flex-col justify-between rounded-3xl shadow-xs hover:shadow-lg hover:shadow-rose-500/5"
                  >
                    <CardHeader className="p-6 pb-3 gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <Badge
                          variant="outline"
                          className="border-rose-500/30 bg-rose-500/10 text-rose-400 font-semibold"
                        >
                          <span className="flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" />
                            Live Matches
                          </span>
                        </Badge>

                        <span className="text-xs font-mono font-bold text-muted-foreground">
                          /{tourn.public_slug}
                        </span>
                      </div>

                      <CardTitle className="text-lg font-bold tracking-tight truncate group-hover:text-primary transition-colors">
                        {tourn.name}
                      </CardTitle>

                      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground">
                        <span>{tourn.boards_count} Physical Boards</span>
                        <span>•</span>
                        <span>{tourn.game_mode} Double Out</span>
                      </div>
                    </CardHeader>

                    <CardFooter className="p-6 pt-2 border-t border-border/40 flex items-center justify-between mt-2">
                      <span className="text-xs text-muted-foreground">
                        {tTourn('firstToLegs', { count: tourn.legs_to_win })}
                      </span>
                      <Button asChild size="sm" className="rounded-xl gap-1.5 font-semibold text-xs px-4 bg-rose-600 hover:bg-rose-500 text-white">
                        <Link href={`/dashboard/tournaments/${tourn.id}`}>
                          <span>Referee Matches</span>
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
          Dartify Tournament Platform • Board Match Refereeing
        </div>
      </footer>
    </div>
  );
}
