import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { findUserProfile } from '@/infrastructure/supabase/read-models/listing-views';
import { AdHocHubClient } from '@/features/ad-hoc-match/AdHocHubClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function PlayHubPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let currentUserName: string | null = null;
  if (user) {
    const profile = await findUserProfile(supabase, user.id);
    currentUserName = profile?.nickname || profile?.full_name || null;
  }

  return (
    <AdHocHubClient
      currentUserId={user?.id || null}
      currentUserName={currentUserName}
    />
  );
}
