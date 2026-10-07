import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { signOutAction } from '@/app/auth/actions';
import { getTranslations } from 'next-intl/server';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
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
        {/* Welcome & Action Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 p-8 rounded-2xl border border-border/70 bg-card/40 backdrop-blur-sm">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {t('welcome')}, {profile?.full_name || user.email?.split('@')[0]}
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t('subtitle')}
            </p>
          </div>

          <Button asChild size="default" className="rounded-xl px-5 font-semibold gap-2 shadow-sm shrink-0">
            <Link href="/dashboard/tournaments/new">
              <Plus className="w-4 h-4" />
              {t('createTournament')}
            </Link>
          </Button>
        </div>

        {/* Tournaments List Section */}
        <div className="flex flex-col gap-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" />
              {t('yourTournaments')}
            </h2>
            <Badge variant="outline" className="font-mono text-xs px-2.5 py-0.5">
              {tournaments?.length || 0} {t('total')}
            </Badge>
          </div>

          {!tournaments || tournaments.length === 0 ? (
            /* Clean Empty State */
            <div className="p-14 border border-dashed border-border/80 rounded-2xl bg-card/20 flex flex-col items-center text-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-muted/60 border border-border/80 flex items-center justify-center text-muted-foreground">
                <Layers className="w-5 h-5" />
              </div>
              <div className="flex flex-col gap-1 max-w-sm">
                <h3 className="text-base font-semibold">
                  {t('noTournamentsTitle')}
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t('noTournamentsDesc')}
                </p>
              </div>
              <Button asChild variant="secondary" size="sm" className="rounded-xl mt-2 gap-1.5 px-4 font-medium">
                <Link href="/dashboard/tournaments/new">
                  <Plus className="w-3.5 h-3.5" />
                  {t('createFirst')}
                </Link>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {tournaments.map((tournament) => (
                <Card
                  key={tournament.id}
                  className="border border-border/70 hover:border-border transition-all duration-200 bg-card/50 hover:bg-card/80 flex flex-col justify-between"
                >
                  <CardHeader className="p-6 pb-4 gap-3">
                    <div className="flex items-center justify-between">
                      <span className={`text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-full border ${
                        tournament.status === 'open'
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                          : tournament.status === 'in_progress'
                          ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                          : 'bg-muted text-muted-foreground border-border'
                      }`}>
                        {tournament.status === 'open'
                          ? tTourn('status.open')
                          : tournament.status === 'in_progress'
                          ? tTourn('status.in_progress')
                          : tournament.status === 'completed'
                          ? tTourn('status.completed')
                          : tournament.status}
                      </span>
                      <span className="text-xs text-muted-foreground font-mono">
                        {tournament.boards_count} {t('boards')}
                      </span>
                    </div>

                    <CardTitle className="text-base font-bold line-clamp-1">
                      {tournament.name}
                    </CardTitle>

                    <div className="flex items-center gap-4 text-xs text-muted-foreground pt-1">
                      <span className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-muted-foreground" />
                        {t('max')} {tournament.max_players}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Target className="w-3.5 h-3.5 text-muted-foreground" />
                        {getModeLabel(tournament.game_mode)}
                      </span>
                    </div>
                  </CardHeader>

                  <CardFooter className="p-6 pt-0 flex items-center gap-2 border-t border-border/40 mt-3 pt-4">
                    <Button asChild size="sm" variant="secondary" className="flex-1 rounded-xl font-medium text-xs">
                      <Link href={`/dashboard/tournaments/${tournament.id}`}>
                        {t('manageBracket')}
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline" className="rounded-xl px-2.5" title={tTourn('tvView')}>
                      <Link href={`/tv/${tournament.id}`} target="_blank">
                        <Tv className="w-4 h-4 text-sky-400" />
                      </Link>
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
