import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { signOutAction } from '@/app/auth/actions';
import { getTranslations } from 'next-intl/server';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { 
  Trophy, 
  LogOut, 
  Plus, 
  Tv, 
  Users, 
  Layers,
  Target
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

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col antialiased">
      {/* Top Navbar */}
      <header className="border-b border-border/60 bg-background/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-rose-600 flex items-center justify-center text-base shadow-sm">
                🎯
              </div>
              <span className="font-bold text-lg tracking-tight">
                Dartify
              </span>
            </Link>
            <span className="text-muted-foreground/40 font-light">/</span>
            <span className="text-xs font-medium text-muted-foreground">
              {tNav('organizerConsole')}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <LanguageSwitcher />

            <Button asChild variant="outline" size="sm" className="rounded-xl gap-1.5 text-xs border-border/80">
              <Link href="/tv" target="_blank">
                <Tv className="w-3.5 h-3.5 text-sky-400" />
                <span className="hidden sm:inline">Dartify TV</span>
              </Link>
            </Button>

            <div className="hidden sm:flex flex-col text-right">
              <span className="text-xs font-semibold">
                {profile?.full_name || 'Organizer'}
              </span>
              <span className="text-[11px] text-muted-foreground font-mono">
                {user.email}
              </span>
            </div>

            <form action={signOutAction}>
              <Button
                type="submit"
                variant="outline"
                size="sm"
                className="rounded-xl gap-1.5 text-xs text-muted-foreground hover:text-destructive"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{tNav('signOut')}</span>
              </Button>
            </form>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 md:py-12 flex flex-col gap-10">
        {/* Welcome & Organizer Command Strip */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 p-7 md:p-8 rounded-3xl border border-border/70 bg-card/50 backdrop-blur-md relative overflow-hidden shadow-lg">
          <div className="flex flex-col gap-2 z-10">
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase font-extrabold tracking-widest text-primary flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-primary" />
                {tNav('organizerConsole')}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {t('welcome')}, {profile?.full_name || user.email?.split('@')[0]}
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-xl">
              {t('subtitle')}
            </p>
          </div>

          <div className="flex items-center gap-3 z-10 shrink-0">
            <Button asChild size="lg" className="rounded-2xl px-6 font-semibold gap-2 shadow-md shadow-primary/20 hover:shadow-primary/30 transition-all">
              <Link href="/dashboard/tournaments/new">
                <Plus className="w-4 h-4" />
                <span>{t('createTournament')}</span>
              </Link>
            </Button>
          </div>
        </div>

        {/* Quick KPI Metrics Strip */}
        {tournaments && tournaments.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl border border-border/60 bg-card/40 backdrop-blur-xs flex flex-col gap-1">
              <span className="text-xs font-medium text-muted-foreground">{t('total')}</span>
              <span className="text-2xl font-black font-mono tracking-tight">{tournaments.length}</span>
            </div>

            <div className="p-4 rounded-2xl border border-border/60 bg-card/40 backdrop-blur-xs flex flex-col gap-1">
              <span className="text-xs font-medium text-amber-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                {tTourn('status.in_progress')}
              </span>
              <span className="text-2xl font-black font-mono tracking-tight text-amber-400">
                {tournaments.filter(t => t.status === 'in_progress').length}
              </span>
            </div>

            <div className="p-4 rounded-2xl border border-border/60 bg-card/40 backdrop-blur-xs flex flex-col gap-1">
              <span className="text-xs font-medium text-emerald-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                {tTourn('status.open')}
              </span>
              <span className="text-2xl font-black font-mono tracking-tight text-emerald-400">
                {tournaments.filter(t => t.status === 'open').length}
              </span>
            </div>

            <div className="p-4 rounded-2xl border border-border/60 bg-card/40 backdrop-blur-xs flex flex-col gap-1">
              <span className="text-xs font-medium text-muted-foreground">{t('boards')}</span>
              <span className="text-2xl font-black font-mono tracking-tight">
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
            <Badge variant="outline" className="font-mono text-xs px-2.5 py-0.5 rounded-lg border-border/70">
              {tournaments?.length || 0} {t('total')}
            </Badge>
          </div>

          {!tournaments || tournaments.length === 0 ? (
            /* Clean Empty State */
            <div className="p-16 border border-dashed border-border/70 rounded-3xl bg-card/20 flex flex-col items-center text-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-muted/40 border border-border/70 flex items-center justify-center text-muted-foreground shadow-xs">
                <Layers className="w-6 h-6" />
              </div>
              <div className="flex flex-col gap-1.5 max-w-sm">
                <h3 className="text-lg font-bold">
                  {t('noTournamentsTitle')}
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t('noTournamentsDesc')}
                </p>
              </div>
              <Button asChild size="default" className="rounded-xl mt-3 gap-2 px-5 font-semibold shadow-md shadow-primary/20">
                <Link href="/dashboard/tournaments/new">
                  <Plus className="w-4 h-4" />
                  <span>{t('createFirst')}</span>
                </Link>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {tournaments.map((tournament) => (
                <div
                  key={tournament.id}
                  className="rounded-2xl border border-border/70 bg-card/50 hover:bg-card/80 hover:border-primary/40 transition-all duration-200 shadow-sm hover:shadow-md flex flex-col justify-between overflow-hidden group"
                >
                  <div className="p-6 pb-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-full border flex items-center gap-1.5 ${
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
                          ? tTourn('status.open')
                          : tournament.status === 'in_progress'
                          ? tTourn('status.in_progress')
                          : tournament.status === 'completed'
                          ? tTourn('status.completed')
                          : tournament.status}
                      </span>
                      <span className="text-xs text-muted-foreground font-mono bg-muted/30 px-2 py-0.5 rounded-md border border-border/40">
                        {tournament.boards_count} {t('boards')}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                      {tournament.name}
                    </h3>

                    <div className="flex items-center gap-3 text-xs text-muted-foreground pt-1">
                      <span className="inline-flex items-center gap-1.5 bg-muted/20 px-2.5 py-1 rounded-lg border border-border/40">
                        <Users className="w-3.5 h-3.5 text-muted-foreground/70" />
                        <span>{t('max')} {tournament.max_players}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 bg-muted/20 px-2.5 py-1 rounded-lg border border-border/40">
                        <Target className="w-3.5 h-3.5 text-muted-foreground/70" />
                        <span>{getModeLabel(tournament.game_mode)}</span>
                      </span>
                    </div>
                  </div>

                  <div className="p-4 bg-muted/10 border-t border-border/40 flex items-center gap-2">
                    <Button asChild size="sm" variant="default" className="flex-1 h-10 rounded-xl font-semibold text-xs sm:text-sm shadow-xs">
                      <Link href={`/dashboard/tournaments/${tournament.id}`}>
                        {t('manageBracket')}
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline" className="h-10 w-10 p-0 rounded-xl border-border/70 hover:border-sky-500/40 shrink-0" title={tTourn('tvView')}>
                      <Link href={`/tv/${tournament.id}`} target="_blank">
                        <Tv className="w-4 h-4 text-sky-400" />
                      </Link>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
