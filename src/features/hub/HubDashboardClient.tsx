"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  Target,
  Smartphone,
  QrCode,
  Tv,
  Trophy,
  Shield,
  Building2,
  User,
  Settings,
  LayoutDashboard,
  ArrowRight,
  Sparkles,
} from "@/components/icons";
import { AppFrame, AppHeader, PageContainer, PageHeader, AppFooter } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/StatusBadge";
import { InlineNotice } from "@/components/InlineNotice";

interface HubDashboardClientProps {
  user: {
    id: string;
    email?: string | null;
    fullName?: string | null;
  } | null;
  isApprovedOrganizer: boolean;
  isAdmin: boolean;
}

/* -------------------------------------------------------------------------- */
/* Section 1: Hero Play Card (Asymmetric Featured Card)                      */
/* -------------------------------------------------------------------------- */
interface HeroPlayCardProps {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  desc: string;
  cta: string;
}

function HeroPlayCard({ href, icon: Icon, title, desc, cta }: HeroPlayCardProps) {
  return (
    <Link
      href={href}
      className="group relative rounded-2xl border border-primary/30 bg-card/85 p-6 sm:p-7 hover:border-primary/60 hover:bg-card/95 transition-all duration-200 shadow-xs hover:shadow-md flex flex-col justify-between gap-6 select-none lg:col-span-2"
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <Icon className="size-8 text-primary transition-transform group-hover:scale-105 shrink-0" />
          <span className="text-xs font-semibold text-primary inline-flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
            <span>{cta}</span>
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
          </span>
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="text-xl sm:text-2xl font-bold text-foreground group-hover:text-primary transition-colors leading-tight">
            {title}
          </h3>
          <p className="text-sm text-muted-foreground leading-relaxed max-w-xl">
            {desc}
          </p>
        </div>
      </div>

      <div className="pt-2">
        <span className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-xl bg-primary-solid text-primary-foreground text-xs font-semibold shadow-xs group-hover:bg-primary-solid/90 transition-colors">
          <span>{cta}</span>
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}

/* -------------------------------------------------------------------------- */
/* Section 1 Companion / Section 3 Compact Card                               */
/* -------------------------------------------------------------------------- */
interface CompactCardProps {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  desc: string;
  accent?: boolean;
}

function CompactCard({
  href,
  icon: Icon,
  title,
  desc,
  accent = false,
}: CompactCardProps) {
  return (
    <Link
      href={href}
      className={`group relative rounded-2xl border p-5 hover:bg-card/90 transition-all duration-200 shadow-xs hover:shadow-md flex flex-col justify-between gap-3 select-none flex-1 ${
        accent
          ? "border-primary/40 bg-card/80 hover:border-primary/70"
          : "border-border/50 bg-card/60 hover:border-border/80"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <Icon
          className={`size-6 shrink-0 transition-transform group-hover:scale-105 ${
            accent ? "text-primary" : "text-foreground/80 group-hover:text-primary"
          }`}
        />
        <ArrowRight className="size-4 text-muted-foreground/60 transition-transform group-hover:translate-x-1 group-hover:text-primary shrink-0 mt-0.5" />
      </div>

      <div className="flex flex-col gap-1 min-w-0">
        <h3 className="text-base font-bold text-foreground group-hover:text-primary transition-colors leading-snug break-words">
          {title}
        </h3>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          {desc}
        </p>
      </div>
    </Link>
  );
}

/* -------------------------------------------------------------------------- */
/* Section 2: Directory 4-Column Card                                         */
/* -------------------------------------------------------------------------- */
interface DirectoryCardProps {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  desc: string;
}

function DirectoryCard({
  href,
  icon: Icon,
  title,
  desc,
}: DirectoryCardProps) {
  return (
    <Link
      href={href}
      className="group relative rounded-2xl border border-border/50 bg-card/60 p-5 hover:border-border/80 hover:bg-card/90 transition-all duration-200 shadow-xs hover:shadow-md flex flex-col justify-between gap-3.5 select-none"
    >
      <div className="flex items-start justify-between gap-2">
        <Icon className="size-5.5 text-foreground/80 group-hover:text-primary transition-colors shrink-0" />
        <ArrowRight className="size-4 text-muted-foreground/50 transition-transform group-hover:translate-x-1 group-hover:text-primary shrink-0" />
      </div>

      <div className="flex flex-col gap-1 min-w-0">
        <h3 className="text-sm sm:text-base font-bold text-foreground group-hover:text-primary transition-colors leading-snug">
          {title}
        </h3>
        <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
          {desc}
        </p>
      </div>
    </Link>
  );
}

/* -------------------------------------------------------------------------- */
/* Section 4: Management Banner Card                                          */
/* -------------------------------------------------------------------------- */
interface ManagementBannerCardProps {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  desc: string;
  cta: string;
  accent?: boolean;
}

function ManagementBannerCard({
  href,
  icon: Icon,
  title,
  desc,
  cta,
  accent = false,
}: ManagementBannerCardProps) {
  return (
    <Link
      href={href}
      className={`group relative rounded-2xl border p-5 sm:p-6 transition-all duration-200 shadow-xs hover:shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4 select-none ${
        accent
          ? "border-primary/40 bg-card/85 hover:border-primary/80 hover:bg-card/95"
          : "border-border/50 bg-card/60 hover:border-border/80 hover:bg-card/90"
      }`}
    >
      <div className="flex items-start sm:items-center gap-4">
        <Icon
          className={`size-7 shrink-0 transition-transform group-hover:scale-105 ${
            accent ? "text-primary" : "text-foreground/80 group-hover:text-primary"
          }`}
        />
        <div className="flex flex-col gap-1">
          <h3 className="text-base sm:text-lg font-bold text-foreground group-hover:text-primary transition-colors">
            {title}
          </h3>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-xl">
            {desc}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 text-xs font-semibold text-primary shrink-0">
        <span>{cta}</span>
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
      </div>
    </Link>
  );
}

/* -------------------------------------------------------------------------- */
/* Section Header Container                                                   */
/* -------------------------------------------------------------------------- */
function SectionHeader({
  title,
  desc,
}: {
  title: string;
  desc?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <h2 className="text-base sm:text-lg font-bold text-foreground tracking-tight">
        {title}
      </h2>
      {desc && (
        <p className="text-xs sm:text-sm text-muted-foreground font-normal">
          {desc}
        </p>
      )}
    </div>
  );
}

export function HubDashboardClient({
  user,
  isApprovedOrganizer,
  isAdmin,
}: HubDashboardClientProps) {
  const t = useTranslations("Hub");

  const displayName =
    user?.fullName ||
    (user?.email ? user.email.split("@")[0] : null) ||
    t("roleGuest");

  return (
    <AppFrame>
      <AppHeader
        user={user ? { email: user.email } : null}
        isAuthenticated={Boolean(user)}
        isOrganizer={isApprovedOrganizer}
        isAdmin={isAdmin}
        context={user ? t("userEyebrow") : t("guestEyebrow")}
      />

      <PageContainer className="gap-8 sm:gap-10 py-6 sm:py-8 max-w-6xl">
        {/* Page Header */}
        <PageHeader
          eyebrow={user ? t("userEyebrow") : t("guestEyebrow")}
          title={
            user ? (
              <span className="flex flex-wrap items-center gap-2.5">
                <span>{t("userTitle", { name: displayName })}</span>
                <StatusBadge tone="brand">
                  {isAdmin
                    ? t("roleAdmin")
                    : isApprovedOrganizer
                    ? t("roleOrganizer")
                    : t("rolePlayer")}
                </StatusBadge>
              </span>
            ) : (
              t("guestTitle")
            )
          }
          description={user ? t("userSubtitle") : t("guestSubtitle")}
          divided
        />

        {/* Guest Banner (Rendered strictly for unauthenticated users) */}
        {!user && (
          <InlineNotice tone="information" className="rounded-2xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <span className="font-semibold text-foreground text-sm">
                  {t("guestBannerTitle")}
                </span>
                <span className="text-xs sm:text-sm text-muted-foreground">
                  {t("guestBannerDesc")}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  asChild
                  size="sm"
                  className="h-8 rounded-lg bg-primary-solid hover:bg-primary-solid/90 text-primary-foreground px-3 text-xs font-semibold"
                >
                  <Link href="/auth/login">{t("guestSignIn")}</Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-8 rounded-lg border-border/60 hover:bg-muted/20 px-3 text-xs font-semibold"
                >
                  <Link href="/auth/register">{t("guestSignUp")}</Link>
                </Button>
              </div>
            </div>
          </InlineNotice>
        )}

        {/* Section: Management & Administration (Rendered ONLY for Organizers/Admins, placed at the top) */}
        {(isApprovedOrganizer || isAdmin) && (
          <section className="flex flex-col gap-4">
            <SectionHeader
              title={t("sectionManagement")}
              desc={t("sectionManagementDesc")}
            />
            <div className="flex flex-col gap-3.5">
              {isApprovedOrganizer && (
                <ManagementBannerCard
                  href="/dashboard"
                  icon={LayoutDashboard}
                  title={t("cardOrganizerTitle")}
                  desc={t("cardOrganizerDesc")}
                  cta={t("cardOrganizerCta")}
                  accent
                />
              )}
              {isAdmin && (
                <ManagementBannerCard
                  href="/admin"
                  icon={Shield}
                  title={t("cardAdminTitle")}
                  desc={t("cardAdminDesc")}
                  cta={t("cardAdminCta")}
                />
              )}
            </div>
          </section>
        )}

        {/* Section 1: Play & Scoring (Asymmetric 2:1 Layout with Featured Hero Card) */}
        <section className="flex flex-col gap-4">
          <SectionHeader
            title={t("sectionPlay")}
            desc={t("sectionPlayDesc")}
          />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <HeroPlayCard
              href="/play"
              icon={Target}
              title={t("cardPlayTitle")}
              desc={t("cardPlayDesc")}
              cta={t("cardPlayCta")}
            />
            <div className="flex flex-col gap-4 lg:col-span-1">
              <CompactCard
                href="/scorer"
                icon={Smartphone}
                title={t("cardScorerTitle")}
                desc={t("cardScorerDesc")}
              />
              <CompactCard
                href="/join"
                icon={QrCode}
                title={t("cardJoinTitle")}
                desc={t("cardJoinDesc")}
              />
            </div>
          </div>
        </section>

        {/* Section 2: Arena & Competitions (Balanced 4-Column Directory Grid) */}
        <section className="flex flex-col gap-4">
          <SectionHeader
            title={t("sectionArena")}
            desc={t("sectionArenaDesc")}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            <DirectoryCard
              href="/tv"
              icon={Tv}
              title={t("cardTvTitle")}
              desc={t("cardTvDesc")}
            />
            <DirectoryCard
              href="/tournaments"
              icon={Trophy}
              title={t("cardTournamentsTitle")}
              desc={t("cardTournamentsDesc")}
            />
            <DirectoryCard
              href="/leagues"
              icon={Shield}
              title={t("cardLeaguesTitle")}
              desc={t("cardLeaguesDesc")}
            />
            <DirectoryCard
              href="/clubs"
              icon={Building2}
              title={t("cardClubsTitle")}
              desc={t("cardClubsDesc")}
            />
          </div>
        </section>

        {/* Section 3: Personal Account (Rendered ONLY when logged in) */}
        {user && (
          <section className="flex flex-col gap-4">
            <SectionHeader
              title={t("sectionAccount")}
              desc={t("sectionAccountDesc")}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
              <CompactCard
                href="/player"
                icon={User}
                title={t("cardPlayerTitle")}
                desc={t("cardPlayerDesc")}
              />
              <CompactCard
                href="/settings"
                icon={Settings}
                title={t("cardSettingsTitle")}
                desc={t("cardSettingsDesc")}
              />
              {!isApprovedOrganizer && (
                <CompactCard
                  href="/player?tab=organizer"
                  icon={Sparkles}
                  title={t("cardRequestOrganizerTitle")}
                  desc={t("cardRequestOrganizerDesc")}
                  accent
                />
              )}
            </div>
          </section>
        )}
      </PageContainer>

      <AppFooter />
    </AppFrame>
  );
}
