import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { signOutAction } from '@/app/auth/actions';
import { getTranslations } from 'next-intl/server';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import Link from 'next/link';
import { 
  Trophy, 
  LogOut, 
  Plus, 
  Tv, 
  Users, 
  Calendar, 
  ShieldCheck, 
  Layers 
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
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-[family-name:var(--font-geist-sans)]">
      {/* Top Navbar */}
      <header className="border-b border-zinc-800/80 bg-zinc-900/40 backdrop-blur sticky top-0 z-40 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-600 to-amber-600 flex items-center justify-center font-bold text-white shadow-lg shadow-rose-950/50">
              🎯
            </div>
            <span className="font-extrabold text-lg tracking-tight text-zinc-100">
              Dartify
            </span>
          </Link>
          <span className="text-zinc-600">/</span>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700/60">
            {tNav('organizerConsole')}
          </span>
        </div>

        <div className="flex items-center gap-4">
          <LanguageSwitcher />

          <div className="hidden sm:flex flex-col text-right">
            <span className="text-xs font-semibold text-zinc-200">
              {profile?.full_name || 'Organizer'}
            </span>
            <span className="text-[11px] text-zinc-500 font-mono">
              {user.email}
            </span>
          </div>

          <form action={signOutAction}>
            <button
              type="submit"
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-rose-400 text-xs font-medium transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{tNav('signOut')}</span>
            </button>
          </form>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 flex flex-col gap-8">
        {/* Welcome & Overview Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-gradient-to-br from-zinc-900 via-zinc-900/60 to-zinc-950 border border-zinc-800/80">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-rose-400">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              {t('activeSession')}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-100">
              {t('welcome')}, {profile?.full_name || user.email?.split('@')[0]}
            </h1>
            <p className="text-sm text-zinc-400">
              {t('subtitle')}
            </p>
          </div>

          <Link
            href="/dashboard/tournaments/new"
            className="self-start sm:self-center inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white font-semibold text-xs shadow-lg shadow-rose-950/50 transition-all"
          >
            <Plus className="w-4 h-4" />
            {t('createTournament')}
          </Link>
        </div>

        {/* Tournaments List / Empty State */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-zinc-100 flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              {t('yourTournaments')}
            </h2>
            <span className="text-xs text-zinc-500">
              {tournaments?.length || 0} {t('total')}
            </span>
          </div>

          {!tournaments || tournaments.length === 0 ? (
            /* Empty State */
            <div className="p-12 rounded-3xl bg-zinc-900/40 border border-dashed border-zinc-800 flex flex-col items-center text-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500">
                <Layers className="w-6 h-6" />
              </div>
              <div className="flex flex-col gap-1 max-w-sm">
                <h3 className="text-base font-bold text-zinc-200">
                  {t('noTournamentsTitle')}
                </h3>
                <p className="text-xs text-zinc-500">
                  {t('noTournamentsDesc')}
                </p>
              </div>
              <Link
                href="/dashboard/tournaments/new"
                className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                {t('createFirst')}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {tournaments.map((tournament) => (
                <div
                  key={tournament.id}
                  className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-800/80 hover:border-zinc-700 transition-all flex flex-col justify-between gap-4"
                >
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full border ${
                        tournament.status === 'open'
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                          : tournament.status === 'in_progress'
                          ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                          : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                      }`}>
                        {tournament.status.replace('_', ' ')}
                      </span>
                      <span className="text-xs text-zinc-500 font-mono">
                        {tournament.boards_count} {t('boards')}
                      </span>
                    </div>

                    <h4 className="text-base font-bold text-zinc-100">
                      {tournament.name}
                    </h4>

                    <div className="flex items-center gap-4 text-xs text-zinc-400 pt-1">
                      <span className="flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-zinc-500" />
                        {t('max')} {tournament.max_players}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-zinc-500" />
                        {tournament.game_mode}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-zinc-800/60">
                    <Link
                      href={`/dashboard/tournaments/${tournament.id}`}
                      className="flex-1 text-center py-2 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold transition-colors"
                    >
                      {t('manageBracket')}
                    </Link>
                    <Link
                      href={`/tv/${tournament.id}`}
                      target="_blank"
                      className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-cyan-400 transition-colors"
                      title="Open Live TV View"
                    >
                      <Tv className="w-4 h-4" />
                    </Link>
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
