import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { PlayerJoinClient } from '@/features/player-join/PlayerJoinClient';
import { Button } from '@/components/ui/button';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';

interface PlayerJoinPageProps {
  params: {
    slug: string;
  };
}

export async function generateMetadata({ params }: PlayerJoinPageProps): Promise<Metadata> {
  const { slug } = params;
  const supabase = createClient();

  const { data: tournament } = await supabase
    .from('tournaments')
    .select('name')
    .eq('public_slug', slug)
    .maybeSingle();

  if (!tournament) {
    return {
      title: 'Tournament Not Found • Dartify',
    };
  }

  return {
    title: `${tournament.name} • Player Check-In | Dartify`,
    description: `Official check-in page for ${tournament.name}. Join the live tournament lobby right from your phone.`,
  };
}

export default async function PlayerJoinPage({ params }: PlayerJoinPageProps) {
  const { slug } = params;
  const t = await getTranslations('PlayerJoin');

  const supabase = createClient();

  // Fetch tournament by public slug
  const { data: tournament, error: tournError } = await supabase
    .from('tournaments')
    .select('*')
    .eq('public_slug', slug)
    .maybeSingle();

  if (tournError || !tournament) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-6 text-center antialiased">
        <div className="max-w-md w-full p-8 rounded-2xl border border-border/80 bg-card/60 backdrop-blur-sm flex flex-col items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-destructive/10 border border-destructive/20 flex items-center justify-center text-destructive">
            <AlertCircle className="w-8 h-8" />
          </div>

          <div className="flex flex-col gap-1.5">
            <h1 className="text-xl font-extrabold tracking-tight">
              {t('notFoundTitle')}
            </h1>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t('notFoundDesc')}
            </p>
          </div>

          <Button asChild variant="outline" size="sm" className="rounded-xl mt-2 gap-2 text-xs">
            <Link href="/">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t('backHome')}</span>
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  // Fetch registered players
  const { data: players } = await supabase
    .from('players')
    .select('*')
    .eq('tournament_id', tournament.id)
    .order('created_at', { ascending: true });

  return (
    <PlayerJoinClient
      tournament={tournament}
      players={players || []}
    />
  );
}
