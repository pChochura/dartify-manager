import { createClient } from '@/lib/supabase/server';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Card, CardTitle, CardDescription } from '@/components/ui/card';
import { EditTournamentClient } from './EditTournamentClient';
import { ArrowLeft, Lock } from 'lucide-react';

interface EditTournamentPageProps {
  params: {
    id: string;
  };
}

export default async function EditTournamentPage({ params }: EditTournamentPageProps) {
  const { id } = params;
  const t = await getTranslations('Tournament');
  const tCommon = await getTranslations('Common');

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login');
  }

  const { data: tournament, error } = await supabase
    .from('tournaments')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !tournament) {
    notFound();
  }

  // Ensure only the organizer can edit
  if (tournament.organizer_id !== user.id) {
    redirect('/dashboard');
  }

  const isEditable = tournament.status === 'open';

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col antialiased">
      {/* Top Header */}
      <header className="border-b border-border/60 bg-background/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href={`/dashboard/tournaments/${tournament.id}`}
              className="flex items-center gap-2 text-muted-foreground hover:text-foreground text-sm font-medium transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{tCommon('back')}</span>
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-10 flex flex-col gap-8">
        {!isEditable ? (
          <Card className="border border-border/70 bg-card/60 backdrop-blur-sm p-8 text-center flex flex-col items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-destructive/10 border border-destructive/20 flex items-center justify-center text-destructive">
              <Lock className="w-6 h-6" />
            </div>
            <div className="flex flex-col gap-1 max-w-md">
              <CardTitle className="text-xl font-bold">
                {t('editLockedTitle')}
              </CardTitle>
              <CardDescription className="text-sm">
                {t('editLockedDesc')}
              </CardDescription>
            </div>
            <Button asChild variant="outline" size="sm" className="rounded-xl mt-2">
              <Link href={`/dashboard/tournaments/${tournament.id}`}>
                {tCommon('back')}
              </Link>
            </Button>
          </Card>
        ) : (
          <EditTournamentClient tournament={tournament} />
        )}
      </main>
    </div>
  );
}
