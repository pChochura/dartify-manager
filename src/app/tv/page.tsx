import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { 
  Tv, 
  Target, 
  Users, 
  Layers, 
  ArrowRight, 
  Trophy, 
  Radio, 
  LayoutDashboard
} from 'lucide-react';
import { TVHubSearchForm } from './TVHubSearchForm';

export default async function TVHubPage() {
  const t = await getTranslations('TV');
  const tTourn = await getTranslations('Tournament');

  const supabase = createClient();

  // Fetch recent tournaments (in_progress, open, completed)
  const { data: tournaments } = await supabase
    .from('tournaments')
    .select('*, players(count)')
    .order('created_at', { ascending: false })
    .limit(24);

  // Prioritize active and open tournaments at the top
  const sortedTournaments = [...(tournaments || [])].sort((a, b) => {
    const statusScore: Record<string, number> = {
      in_progress: 3,
      open: 2,
      completed: 1,
      cancelled: 0,
    };
    const scoreA = statusScore[a.status] || 0;
    const scoreB = statusScore[b.status] || 0;
    if (scoreA !== scoreB) return scoreB - scoreA;
    return new Date(b.created_at || '').getTime() - new Date(a.created_at || '').getTime();
  });

  return (
    <div className="min-h-screen bg-[#07090e] text-slate-100 flex flex-col justify-between overflow-x-hidden select-none font-sans">
      {/* Top Header */}
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md px-6 py-4 flex items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/20 border border-primary/40 flex items-center justify-center text-primary shadow-sm shadow-primary/20">
            <Tv className="w-5 h-5 text-sky-400" />
          </div>
          <div>
            <h1 className="text-sm font-black tracking-widest text-primary uppercase leading-tight">
              DARTIFY TV
            </h1>
            <p className="text-xs text-slate-400 font-medium">
              {t('liveScoreboard')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <LanguageSwitcher />
          <Button asChild variant="outline" size="sm" className="rounded-xl border-slate-800 bg-slate-900/80 hover:bg-slate-800 text-slate-300">
            <Link href="/dashboard" className="flex items-center gap-2">
              <LayoutDashboard className="w-4 h-4 text-slate-400" />
              <span className="hidden sm:inline">{t('backToDashboard')}</span>
            </Link>
          </Button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-6xl w-full mx-auto px-6 py-10 flex-1 flex flex-col gap-8">
        {/* Hero banner */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-6 border-b border-slate-800/60">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/10 border border-sky-500/20 text-sky-400 text-xs font-semibold mb-3">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              <span>16:9 Display Hub</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              {t('hubTitle')}
            </h2>
            <p className="text-slate-400 text-sm sm:text-base mt-1.5 max-w-xl">
              {t('hubSubtitle')}
            </p>
          </div>

          {/* Quick jump to Slug / PIN input */}
          <div className="w-full md:w-auto">
            <TVHubSearchForm placeholder={t('enterSlugPlaceholder')} openText={t('openBoard')} />
          </div>
        </div>

        {/* Tournament Cards Grid */}
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>{t('activeTournaments')}</span>
            </h3>
            <span className="text-xs font-mono text-slate-400">
              {sortedTournaments.length} {sortedTournaments.length === 1 ? 'turniej' : 'turniejów'}
            </span>
          </div>

          {sortedTournaments.length === 0 ? (
            <div className="rounded-3xl border border-slate-800/80 bg-slate-950/60 p-12 text-center flex flex-col items-center justify-center">
              <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-600 mb-4">
                <Tv className="w-8 h-8" />
              </div>
              <h4 className="text-lg font-bold text-white mb-1.5">{t('noActiveTournaments')}</h4>
              <p className="text-slate-400 text-sm max-w-md mb-6">{t('noActiveTournamentsDesc')}</p>
              <Button asChild className="rounded-xl">
                <Link href="/dashboard/tournaments/new">
                  {tTourn('createNewTitle')}
                </Link>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {sortedTournaments.map((tournament) => {
                const playerCount = (tournament.players as unknown as { count: number }[])?.[0]?.count ?? 0;
                const targetSlug = tournament.public_slug || tournament.id;

                return (
                  <Card
                    key={tournament.id}
                    className="flex flex-col justify-between border-slate-800/80 bg-slate-950/60 hover:bg-slate-900/60 hover:border-slate-700/80 transition-all shadow-lg rounded-2xl group overflow-hidden"
                  >
                    <CardHeader className="p-5 pb-3">
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border flex items-center gap-1.5 ${
                            tournament.status === 'in_progress'
                              ? 'bg-rose-500/15 border-rose-500/40 text-rose-400'
                              : tournament.status === 'completed'
                              ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                              : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                          }`}
                        >
                          {tournament.status === 'in_progress' && (
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />
                          )}
                          {tournament.status === 'in_progress'
                            ? t('status.in_progress')
                            : tournament.status === 'completed'
                            ? t('status.completed')
                            : t('status.open')}
                        </span>

                        <span className="text-[11px] font-mono text-slate-500 truncate max-w-[120px]">
                          /{targetSlug}
                        </span>
                      </div>

                      <CardTitle className="text-lg font-bold text-white group-hover:text-primary transition-colors line-clamp-1">
                        {tournament.name}
                      </CardTitle>

                      <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-slate-800/60 text-xs text-slate-300">
                        <Badge variant="outline" className="border-slate-800 bg-slate-900/90 text-slate-300 font-normal py-0.5 px-2">
                          <Target className="w-3 h-3 text-sky-400 mr-1.5" />
                          {tournament.game_mode}
                        </Badge>
                        <Badge variant="outline" className="border-slate-800 bg-slate-900/90 text-slate-300 font-normal py-0.5 px-2">
                          <Layers className="w-3 h-3 text-amber-400 mr-1.5" />
                          {t('boardsCount', { count: tournament.boards_count })}
                        </Badge>
                        <Badge variant="outline" className="border-slate-800 bg-slate-900/90 text-slate-300 font-normal py-0.5 px-2">
                          <Users className="w-3 h-3 text-emerald-400 mr-1.5" />
                          {t('playersCount', { count: playerCount })}
                        </Badge>
                      </div>
                    </CardHeader>

                    <CardFooter className="p-5 pt-3">
                      <Button
                        asChild
                        className={`w-full rounded-xl font-bold transition-all shadow-md ${
                          tournament.status === 'in_progress'
                            ? 'bg-primary hover:bg-primary/90 text-primary-foreground shadow-primary/20'
                            : 'bg-slate-800 hover:bg-slate-700 text-white'
                        }`}
                      >
                        <Link href={`/tv/${targetSlug}`} className="flex items-center justify-center gap-2">
                          <span>{t('openBoard')}</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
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

      {/* Footer ticker */}
      <footer className="border-t border-slate-800/80 bg-slate-950/80 px-6 py-3 text-center text-xs text-slate-500 font-mono">
        DARTIFY SCOREBOARD SYSTEM • DESIGNED FOR 1080P & 4K PUB DISPLAYS
      </footer>
    </div>
  );
}
