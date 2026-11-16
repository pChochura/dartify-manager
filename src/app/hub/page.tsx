import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserAccess } from "@/infrastructure/supabase/auth-guard";
import { HubDashboardClient } from "@/features/hub/HubDashboardClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Nav");
  return {
    title: `${t("hub")} • Dartify`,
    description: "Launchpad with all Dartify game modes, spectator displays, and tournament tools.",
  };
}

export default async function HubPage() {
  const supabase = createClient();
  const access = await getAuthenticatedUserAccess(supabase);
  const user = access.user;

  return (
    <HubDashboardClient
      user={
        user
          ? {
              id: user.id,
              email: user.email,
              fullName:
                (user.user_metadata?.full_name as string | undefined) ||
                (access.profile?.email ? access.profile.email.split("@")[0] : null),
            }
          : null
      }
      isApprovedOrganizer={access.isApprovedOrganizer}
      isAdmin={access.isAdmin}
    />
  );
}
