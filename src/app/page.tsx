import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserAccess } from "@/infrastructure/supabase/auth-guard";
import { Button } from "@/components/ui/button";
import { AppFrame, AppHeader, PageContainer, AppFooter } from "@/components/AppLayout";
import {
  Trophy,
  Shield,
  Building2,
  Tv,
  Smartphone,
  QrCode,
  ArrowRight,
  Radio,
  Target,
  Zap,
  ShieldCheck,
} from '@/components/icons';

export default async function Home() {
  const supabase = createClient();
  const access = await getAuthenticatedUserAccess(supabase);
  const user = access.user;

  const t = await getTranslations("Home");
  const tNav = await getTranslations("Nav");
  const tCommon = await getTranslations("Common");

  const modules = [
    {
      title: t("modules.dashboardTitle"),
      description: t("modules.dashboardDesc"),
      badge: t("modules.dashboardBadge"),
      href: "/dashboard",
      icon: Trophy,
    },
    {
      title: t("modules.leaguesTitle"),
      description: t("modules.leaguesDesc"),
      badge: t("modules.leaguesBadge"),
      href: "/leagues",
      icon: Shield,
    },
    {
      title: t("modules.clubsTitle"),
      description: t("modules.clubsDesc"),
      badge: t("modules.clubsBadge"),
      href: "/clubs",
      icon: Building2,
    },
    {
      title: t("modules.scorerTitle"),
      description: t("modules.scorerDesc"),
      badge: t("modules.scorerBadge"),
      href: "/scorer",
      icon: Smartphone,
    },
    {
      title: t("modules.tvTitle"),
      description: t("modules.tvDesc"),
      badge: t("modules.tvBadge"),
      href: "/tv",
      icon: Tv,
    },
    {
      title: t("modules.joinTitle"),
      description: t("modules.joinDesc"),
      badge: t("modules.joinBadge"),
      href: "/join",
      icon: QrCode,
    },
  ];

  return (
    <AppFrame className="selection:bg-primary/30 selection:text-white">
      {/* Navigation Header */}
      <AppHeader
        user={user}
        showPlayerNav={false}
        isAuthenticated={Boolean(user)}
        isOrganizer={access.isApprovedOrganizer}
        isAdmin={access.isAdmin}
      >
        {user ? (
          <Button asChild size="sm" className="h-9 rounded-xl px-3.5 text-xs font-semibold shadow-xs">
            <Link href={access.isApprovedOrganizer ? "/dashboard" : "/player"}>
              {access.isApprovedOrganizer ? tNav("dashboard") : tNav("playerDashboard")}
            </Link>
          </Button>
        ) : (
          <Button asChild size="sm" className="h-9 rounded-xl px-3.5 text-xs font-semibold shadow-xs">
            <Link href="/auth/login">{tNav("signIn")}</Link>
          </Button>
        )}
      </AppHeader>

      <PageContainer className="gap-16 sm:gap-20 py-8 sm:py-16">
        {/* Confident Editorial Hero */}
        <section className="flex flex-col items-center text-center gap-6 max-w-3xl mx-auto pt-4 sm:pt-8">
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight leading-[1.08] text-foreground">
            {t("titlePrefix")}{" "}
            <span className="text-primary">{t("titleHighlight")}</span>
          </h1>

          <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-2xl font-normal">
            {t("description")}
          </p>

          <div className="flex flex-col items-center gap-3 pt-2">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button
                asChild
                size="lg"
                className="h-11 rounded-xl bg-primary hover:bg-primary/90 text-white ps-7 pe-6 font-bold shadow-sm"
              >
                <Link href={user ? "/dashboard/tournaments/new" : "/auth/login?role=organizer&next=/dashboard/tournaments/new"}>
                  <span>{t("createTournamentBtn")}</span>
                  <ArrowRight className="size-4 ms-2" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="h-11 rounded-xl border border-border/60 hover:bg-muted/30 text-foreground px-6 font-semibold shadow-xs group"
              >
                <Link href="/join">
                  <Radio className="size-4 me-2 text-primary" />
                  <span>{t("followLiveBtn")}</span>
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="h-11 rounded-xl border border-border/60 hover:bg-muted/30 text-foreground px-6 font-semibold shadow-xs group"
              >
                <Link href="/play">
                  <Target className="size-4 me-2 text-primary" />
                  <span>{tNav("play")}</span>
                </Link>
              </Button>
            </div>

            <p className="text-xs text-muted-foreground/80 flex items-center justify-center gap-1.5 pt-1">
              <ShieldCheck className="size-3.5 text-primary shrink-0" />
              <span>{t("heroOrganizerNotice")}</span>
            </p>
          </div>
        </section>

        {/* The 6 Core Operational Surfaces */}
        <section className="flex flex-col gap-6 w-full">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {modules.map((module) => {
              const Icon = module.icon;
              const isOrganizerModule = module.badge === t("modules.dashboardBadge");

              return (
                <Link
                  key={module.title}
                  href={module.href}
                  className="group relative flex flex-col justify-between gap-6 p-6 sm:p-8 rounded-2xl border border-border/50 bg-card/40 hover:bg-card/80 transition-all duration-200 hover:border-border/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex flex-col gap-4">
                    <div className="flex items-start justify-between">
                      <div className="size-11 rounded-xl bg-muted/40 border border-border/50 flex items-center justify-center text-muted-foreground group-hover:text-primary transition-colors">
                        <Icon className="size-5" />
                      </div>
                      <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground/80 font-semibold px-2.5 py-1 rounded-md bg-muted/30 border border-border/30 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                        {isOrganizerModule && (
                          <ShieldCheck className="size-3 text-primary shrink-0" />
                        )}
                        {module.badge}
                      </span>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <h2 className="text-xl font-bold tracking-tight text-foreground transition-colors group-hover:text-primary">
                        {module.title}
                      </h2>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {module.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-semibold text-primary pt-2">
                    <span>{tCommon("launch")}</span>
                    <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Verified Organizer Program */}
        <section className="flex flex-col gap-6 w-full">
          <div className="flex flex-col gap-1.5 text-left sm:text-center sm:items-center">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              {t("verifiedSection.tagline")}
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              {t("verifiedSection.heading")}
            </h2>
            <p className="text-sm text-muted-foreground max-w-2xl leading-relaxed sm:text-center">
              {t("verifiedSection.subheading")}
            </p>
          </div>

          <div className="rounded-2xl border border-border/50 flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-border/40 bg-card/20 overflow-hidden">
            <div className="flex-1 p-6 sm:p-8 flex flex-col gap-3">
              <div className="size-9 rounded-lg bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-bold text-xs font-mono">
                01
              </div>
              <h3 className="text-base font-bold text-foreground">
                {t("verifiedSection.step1Title")}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t("verifiedSection.step1Desc")}
              </p>
            </div>

            <div className="flex-1 p-6 sm:p-8 flex flex-col gap-3">
              <div className="size-9 rounded-lg bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-bold text-xs font-mono">
                02
              </div>
              <h3 className="text-base font-bold text-foreground">
                {t("verifiedSection.step2Title")}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t("verifiedSection.step2Desc")}
              </p>
            </div>

            <div className="flex-1 p-6 sm:p-8 flex flex-col gap-3">
              <div className="size-9 rounded-lg bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-bold text-xs font-mono">
                03
              </div>
              <h3 className="text-base font-bold text-foreground">
                {t("verifiedSection.step3Title")}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t("verifiedSection.step3Desc")}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-center pt-1">
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-9 rounded-xl border border-border/60 hover:bg-muted/30 text-foreground px-4 text-xs font-semibold shadow-xs"
            >
              <Link href={user ? "/player?tab=settings" : "/auth/login?role=organizer&next=/player%3Ftab%3Dsettings"}>
                <ShieldCheck className="size-3.5 me-2 text-primary" />
                <span>{t("verifiedSection.ctaBtn")}</span>
              </Link>
            </Button>
          </div>
        </section>

        {/* From Friday Pub Tournaments to Full Seasons Showcase */}
        <section className="flex flex-col gap-6 w-full">
          <div className="flex flex-col gap-1 text-left sm:text-center sm:items-center">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              {t("ecosystem.tagline")}
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              {t("ecosystem.heading")}
            </h2>
          </div>

          <div className="rounded-2xl border border-border/50 flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-border/40 bg-card/20 overflow-hidden">
            <div className="flex-1 p-6 sm:p-8 flex flex-col gap-3">
              <div className="size-9 rounded-lg bg-primary/10 text-primary border border-primary/20 flex items-center justify-center">
                <Shield className="size-4" />
              </div>
              <h3 className="text-base font-bold text-foreground">
                {t("ecosystem.pillar1Title")}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t("ecosystem.pillar1Desc")}
              </p>
            </div>

            <div className="flex-1 p-6 sm:p-8 flex flex-col gap-3">
              <div className="size-9 rounded-lg bg-primary/10 text-primary border border-primary/20 flex items-center justify-center">
                <Building2 className="size-4" />
              </div>
              <h3 className="text-base font-bold text-foreground">
                {t("ecosystem.pillar2Title")}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t("ecosystem.pillar2Desc")}
              </p>
            </div>

            <div className="flex-1 p-6 sm:p-8 flex flex-col gap-3">
              <div className="size-9 rounded-lg bg-primary/10 text-primary border border-primary/20 flex items-center justify-center">
                <Trophy className="size-4" />
              </div>
              <h3 className="text-base font-bold text-foreground">
                {t("ecosystem.pillar3Title")}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t("ecosystem.pillar3Desc")}
              </p>
            </div>
          </div>
        </section>

        {/* Engineered for Real Pub Conditions */}
        <section className="flex flex-col gap-6 w-full">
          <div className="flex flex-col gap-1 text-left sm:text-center sm:items-center">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              {t("features.tagline")}
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              {t("features.heading")}
            </h2>
          </div>

          <div className="rounded-2xl border border-border/50 flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-border/40 bg-card/20 overflow-hidden">
            <div className="flex-1 p-6 sm:p-8 flex flex-col gap-3">
              <div className="size-9 rounded-lg bg-primary/10 text-primary border border-primary/20 flex items-center justify-center">
                <QrCode className="size-4" />
              </div>
              <h3 className="text-base font-bold text-foreground">
                {t("features.feature1Title")}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t("features.feature1Desc")}
              </p>
            </div>

            <div className="flex-1 p-6 sm:p-8 flex flex-col gap-3">
              <div className="size-9 rounded-lg bg-primary/10 text-primary border border-primary/20 flex items-center justify-center">
                <Zap className="size-4" />
              </div>
              <h3 className="text-base font-bold text-foreground">
                {t("features.feature2Title")}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t("features.feature2Desc")}
              </p>
            </div>

            <div className="flex-1 p-6 sm:p-8 flex flex-col gap-3">
              <div className="size-9 rounded-lg bg-primary/10 text-primary border border-primary/20 flex items-center justify-center">
                <Tv className="size-4" />
              </div>
              <h3 className="text-base font-bold text-foreground">
                {t("features.feature3Title")}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t("features.feature3Desc")}
              </p>
            </div>
          </div>
        </section>

        {/* Clear, Confident Closing Action Banner */}
        <section className="rounded-2xl border border-border/50 py-12 sm:py-16 px-6 sm:px-12 bg-card/30 text-center flex flex-col items-center gap-6 w-full">
          <div className="flex flex-col gap-2.5 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              {t("cta.heading")}
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              {t("cta.description")}
            </p>
          </div>

          <div className="flex flex-col items-center gap-3">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button
                asChild
                size="lg"
                className="h-11 rounded-xl bg-primary hover:bg-primary/90 text-white ps-7 pe-6 font-bold shadow-sm"
              >
                <Link href={user ? "/dashboard/tournaments/new" : "/auth/login?role=organizer&next=/dashboard/tournaments/new"}>
                  <span>{t("cta.primaryBtn")}</span>
                  <ArrowRight className="size-4 ms-2" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="h-11 rounded-xl border border-border/60 hover:bg-muted/30 text-foreground px-6 font-semibold shadow-xs group"
              >
                <Link href="/join">
                  <Radio className="size-4 me-2 text-primary" />
                  <span>{t("cta.secondaryBtn")}</span>
                </Link>
              </Button>
            </div>

            <p className="text-xs text-muted-foreground/75 flex items-center justify-center gap-1.5 pt-1">
              <ShieldCheck className="size-3.5 text-primary shrink-0" />
              <span>{t("cta.organizerNotice")}</span>
            </p>
          </div>
        </section>
      </PageContainer>

      {/* Clean Minimalist Footer */}
      <AppFooter />
    </AppFrame>
  );
}
