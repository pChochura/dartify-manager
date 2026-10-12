import { createClient } from '@/lib/supabase/server';
import { findTournamentById } from '@/infrastructure/supabase/read-models/tournament-views';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Card, CardTitle, CardDescription } from '@/components/ui/card';
import { EditTournamentClient } from './EditTournamentClient';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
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

  const tournament = await findTournamentById(supabase, id);
  if (!tournament) {
    notFound();
  }

  // Ensure only the organizer can edit
  if (tournament.organizer_id !== user.id) {
    redirect('/dashboard');
  }

  const isEditable = tournament.status === 'open';

  return (
    <AppFrame>
      <AppHeader>
        <Button asChild variant="ghost" size="sm">
          <Link href={`/dashboard/tournaments/${tournament.id}`}>
            <ArrowLeft className="size-4" />
            <span>{tCommon('back')}</span>
          </Link>
        </Button>
        <LanguageSwitcher />
      </AppHeader>

      {/* Main Content */}
      <PageContainer>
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
      </PageContainer>
    </AppFrame>
  );
}
