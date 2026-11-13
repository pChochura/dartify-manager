import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserAccess } from "@/infrastructure/supabase/auth-guard";
import { Button } from "@/components/ui/button";
import { AppFrame, AppHeader, AppFooter } from "@/components/AppLayout";

import { HeroScatteredCanvas } from "@/features/landing/components/HeroScatteredCanvas";
import { TournamentStepsSection } from "@/features/landing/components/TournamentStepsSection";
import { NakkaPrefetchedSection } from "@/features/landing/components/NakkaPrefetchedSection";
import { ClubsAndLeaguesSection } from "@/features/landing/components/ClubsAndLeaguesSection";
import { ScorerShortcutsSection } from "@/features/landing/components/ScorerShortcutsSection";
import { RetireExcelPaperSection } from "@/features/landing/components/RetireExcelPaperSection";
import { NakkaHttpClient } from "@/infrastructure/integrations/nakka/client";

export default async function Home() {
  const supabase = createClient();
  const access = await getAuthenticatedUserAccess(supabase);
  const user = access.user;

  const nakkaClient = new NakkaHttpClient();
  const liveNakkaResult = await nakkaClient.fetchLiveTournaments(3).catch(() => null);
  const liveTournaments = liveNakkaResult && liveNakkaResult.ok ? liveNakkaResult.value : [];

  const tNav = await getTranslations("Nav");

  return (
    <AppFrame className="selection:bg-primary/30 selection:text-white">
      {/* 1. Navigation Header */}
      <AppHeader
        user={user}
        showPlayerNav={false}
        isAuthenticated={Boolean(user)}
        isOrganizer={access.isApprovedOrganizer}
        isAdmin={access.isAdmin}
      >
        {user ? (
          <Button
            asChild
            size="sm"
            className="h-9 rounded-xl px-3.5 text-xs font-semibold shadow-xs"
          >
            <Link href={access.isApprovedOrganizer ? "/dashboard" : "/player"}>
              {access.isApprovedOrganizer
                ? tNav("dashboard")
                : tNav("playerDashboard")}
            </Link>
          </Button>
        ) : (
          <Button
            asChild
            size="sm"
            className="h-9 rounded-xl px-3.5 text-xs font-semibold shadow-xs"
          >
            <Link href="/auth/login">{tNav("signIn")}</Link>
          </Button>
        )}
      </AppHeader>

      {/* 2. Hero Canvas with Scattered UI Components (HeyRetro Inspired) */}
      <HeroScatteredCanvas user={user} />

      {/* 3. Core Functionality Steps (Hosting a Tournament Step by Step) */}
      <TournamentStepsSection />

      {/* 4. Contrasting Section: Nakka Compatibility with Prefetched Tournaments */}
      <NakkaPrefetchedSection initialTournaments={liveTournaments} />

      {/* 5. Clubs & Multi-Week League Management */}
      <ClubsAndLeaguesSection />

      {/* 6. The Scorer Engine: X01, Cricket & Instant Shortcuts */}
      <ScorerShortcutsSection />

      {/* 7. The Verdict: Retiring Clipboard, Chalk & Excel + Final CTA */}
      <RetireExcelPaperSection user={user} />

      {/* 8. Clean Minimalist Footer (Matching Contrasting Dark Style) */}
      <AppFooter variant="contrast" />
    </AppFrame>
  );
}
