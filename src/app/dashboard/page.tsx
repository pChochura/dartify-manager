import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { signOutAction } from '@/app/auth/actions';
import { getTranslations } from 'next-intl/server';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Card, 
  CardHeader, 
  CardTitle, 
  CardFooter 
} from '@/components/ui/card';
import Link from 'next/link';
import { 
  Trophy, 
  LogOut, 
  Plus, 
  Tv, 
  Users, 
  ShieldCheck, 
  Layers,
  Target
} from 'lucide-react';

export default async function DashboardPage() {
  const t = await getTranslations('Dashboard');
  const tNav = await getTranslations('Nav');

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

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      {/* Top Navbar */}
      <header className="border-b border-border/80 bg-background/80 backdrop-blur-md sticky top-0 z-40 px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary via-rose-600 to-amber-600 flex items-center justify-center font-bold text-white shadow-lg shadow-primary/20">
              🎯
            </div>
            <span className="font-extrabold text-lg tracking-tight">
              Dartify
            </span>
          </Link>
          <span className="text-muted-foreground/40">/</span>
          <Badge variant="outline" className="font-medium">
            {tNav('organizerConsole')}
          </Badge>
        </div>

        <div className="flex items-center gap-3">
          <LanguageSwitcher />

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
              className="gap-1.5 text-muted-foreground hover:text-destructive"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{tNav('signOut')}</span>
            </Button>
          </form>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 flex flex-col gap-8">
        {/* Welcome & Overview Banner */}
        <Card className="border border-border/80 bg-gradient-to-br from-card via-card/70 to-background p-6 shadow-sm overflow-hidden relative">
          <div className="absolute right-0 top-0 w-80 h-80 bg-primary/5 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 relative z-10">
            <div className="flex flex-col gap-2">
              <Badge variant="secondary" className="w-fit gap-1.5 text-primary border border-primary/20 bg-primary/10 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                {t('activeSession')}
              </Badge>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                {t('welcome')}, {profile?.full_name || user.email?.split('@')[0]}
              </h1>
              <p className="text-sm text-muted-foreground">
                {t('subtitle')}
              </p>
            </div>

            <Button asChild size="lg" className="bg-gradient-to-r from-primary to-rose-600 hover:from-primary/90 hover:to-rose-500 font-semibold shadow-md shadow-primary/20 gap-2 shrink-0">
              <Link href="/dashboard/tournaments/new">
                <Plus className="w-4 h-4" />
                {t('createTournament')}
              </Link>
            </Button>
          </div>
        </Card>

        {/* Tournaments List / Empty State */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              {t('yourTournaments')}
            </h2>
            <Badge variant="outline" className="font-mono text-xs">
              {tournaments?.length || 0} {t('total')}
            </Badge>
          </div>

          {!tournaments || tournaments.length === 0 ? (
            /* Empty State */
            <Card className="p-12 border-dashed border-border/80 bg-card/30 flex flex-col items-center text-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-muted/60 border border-border flex items-center justify-center text-muted-foreground">
                <Layers className="w-6 h-6" />
              </div>
              <div className="flex flex-col gap-1 max-w-sm">
                <h3 className="text-base font-bold">
                  {t('noTournamentsTitle')}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {t('noTournamentsDesc')}
                </p>
              </div>
              <Button asChild variant="secondary" className="mt-2 gap-2">
                <Link href="/dashboard/tournaments/new">
                  <Plus className="w-3.5 h-3.5" />
                  {t('createFirst')}
                </Link>
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {tournaments.map((tournament) => (
                <Card
                  key={tournament.id}
                  className="border border-border/80 bg-card/60 hover:bg-card hover:border-border transition-all flex flex-col justify-between shadow-xs overflow-hidden"
                >
                  <CardHeader className="pb-3 gap-2">
                    <div className="flex items-center justify-between">
                      <Badge
                        variant={tournament.status === 'open' ? 'default' : 'secondary'}
                        className={`text-[10px] uppercase font-bold tracking-wider ${
                          tournament.status === 'open'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                            : tournament.status === 'in_progress'
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                            : ''
                        }`}
                      >
                        {tournament.status.replace('_', ' ')}
                      </Badge>
                      <span className="text-xs text-muted-foreground font-mono">
                        {tournament.boards_count} {t('boards')}
                      </span>
                    </div>

                    <CardTitle className="text-base font-bold line-clamp-1">
                      {tournament.name}
                    </CardTitle>

                    <div className="flex items-center gap-4 text-xs text-muted-foreground pt-1">
                      <span className="flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        {t('max')} {tournament.max_players}
                      </span>
                      <span className="flex items-center gap-1">
                        <Target className="w-3.5 h-3.5" />
                        {tournament.game_mode}
                      </span>
                    </div>
                  </CardHeader>

                  <CardFooter className="flex items-center gap-2 border-t border-border/50 bg-muted/20 py-3 px-6">
                    <Button asChild size="sm" variant="secondary" className="flex-1 font-semibold text-xs">
                      <Link href={`/dashboard/tournaments/${tournament.id}`}>
                        {t('manageBracket')}
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline" className="px-2.5" title="Open Live TV View">
                      <Link href={`/tv/${tournament.id}`} target="_blank">
                        <Tv className="w-4 h-4 text-cyan-400" />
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
