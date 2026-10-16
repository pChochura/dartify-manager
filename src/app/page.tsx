import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { signOutAction } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { AppFrame, AppHeader, PageContainer } from "@/components/AppLayout";
import { TooltipGuide } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  Trophy,
  Tv,
  Smartphone,
  QrCode,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Layers,
  Radio,
  Users,
  LogOut,
  Target,
} from '@/components/icons';
import {
  DashboardIllustration,
  CheckInIllustration,
  ScorerIllustration,
  TvIllustration,
  HeroBackgroundArtwork,
  WorkflowBackgroundArtwork,
  MissionBackgroundArtwork,
  RolesBackgroundArtwork,
  CtaBackgroundArtwork,
} from "@/components/LandingIllustrations";

export default async function Home() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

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
      iconColor: "text-muted-foreground group-hover:text-foreground",
      tooltip: t("modules.dashboardDesc"),
      illustration: DashboardIllustration,
    },
    {
      title: t("modules.joinTitle"),
      description: t("modules.joinDesc"),
      badge: t("modules.joinBadge"),
      href: "/join",
      icon: QrCode,
      iconColor: "text-muted-foreground group-hover:text-foreground",
      tooltip: t("modules.joinDesc"),
      illustration: CheckInIllustration,
    },
    {
      title: t("modules.scorerTitle"),
      description: t("modules.scorerDesc"),
      badge: t("modules.scorerBadge"),
      href: "/scorer",
      icon: Smartphone,
      iconColor: "text-muted-foreground group-hover:text-foreground",
      tooltip: t("modules.scorerDesc"),
      illustration: ScorerIllustration,
    },
    {
      title: t("modules.tvTitle"),
      description: t("modules.tvDesc"),
      badge: t("modules.tvBadge"),
      href: "/tv",
      icon: Tv,
      iconColor: "text-muted-foreground group-hover:text-foreground",
      tooltip: t("modules.tvDesc"),
      illustration: TvIllustration,
    },
  ];

  const pillars = [
    {
      title: t("mission.pillar1Title"),
      description: t("mission.pillar1Desc"),
      icon: QrCode,
    },
    {
      title: t("mission.pillar2Title"),
      description: t("mission.pillar2Desc"),
      icon: Smartphone,
    },
    {
      title: t("mission.pillar3Title"),
      description: t("mission.pillar3Desc"),
      icon: Tv,
    },
  ];

  const workflowSteps = [
    {
      number: t("workflow.step1Number"),
      title: t("workflow.step1Title"),
      description: t("workflow.step1Desc"),
      icon: Layers,
    },
    {
      number: t("workflow.step2Number"),
      title: t("workflow.step2Title"),
      description: t("workflow.step2Desc"),
      icon: Smartphone,
    },
    {
      number: t("workflow.step3Number"),
      title: t("workflow.step3Title"),
      description: t("workflow.step3Desc"),
      icon: Radio,
    },
  ];

  return (
    <AppFrame className="selection:bg-primary/30 selection:text-white">
      {/* Navigation Header */}
      <AppHeader user={user} showPlayerNav={false}>
        {user ? (
          <div className="flex items-center gap-2">
            <Button asChild size="sm" variant="ghost" className="h-9 rounded-xl px-3 text-xs font-semibold hidden md:inline-flex">
              <Link href="/player">{tNav("playerDashboard")}</Link>
            </Button>
            <Button asChild size="sm" className="h-9 rounded-xl px-3.5 text-xs font-semibold shadow-xs">
              <Link href="/dashboard">{tNav("dashboard")}</Link>
            </Button>
            <form action={signOutAction} className="hidden sm:inline-flex">
              <TooltipGuide content={tNav("signOut")}>
                <Button
                  type="submit"
                  variant="ghost"
                  size="sm"
                  className="h-9 rounded-xl px-2.5 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
                  aria-label={tNav("signOut")}
                >
                  <LogOut className="size-4" />
                  <span className="hidden sm:inline">{tNav("signOut")}</span>
                </Button>
              </TooltipGuide>
            </form>
          </div>
        ) : (
          <Button asChild size="sm" className="h-9 rounded-xl px-3.5 text-xs font-semibold shadow-xs">
            <Link href="/auth/login">{tNav("signIn")}</Link>
          </Button>
        )}
      </AppHeader>

      <PageContainer className="gap-16 py-10 md:gap-24 md:py-20">
        {/* Editorial Storytelling Hero with Grand Wireframe Artwork */}
        <section className="relative flex flex-col items-center text-center gap-6 max-w-3xl mx-auto pt-6 sm:pt-10">
          <HeroBackgroundArtwork />
          <h1 className="relative z-10 text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight leading-[1.08] text-foreground">
            {t("titlePrefix")}{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-red-500 to-amber-500">
              {t("titleHighlight")}
            </span>
          </h1>

          <p className="relative z-10 text-base sm:text-lg text-muted-foreground leading-relaxed max-w-2xl font-normal">
            {t("description")}
          </p>

          <div className="relative z-10 flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button
              asChild
              size="lg"
              className="h-11 rounded-xl bg-primary hover:bg-primary/90 text-white ps-7 pe-6 font-bold shadow-md shadow-primary/20"
            >
              <Link href={user ? "/dashboard" : "/auth/login?role=organizer&next=/dashboard"}>
                <span>{tNav("organizerConsole")}</span>
                <ArrowRight className="size-4 ms-2" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="h-11 rounded-xl border border-border/60 hover:bg-muted/30 text-foreground px-6 font-semibold shadow-xs"
            >
              <Link href={user ? "/player" : "/auth/login?role=player&next=/player"}>
                <Target className="size-4 me-2 text-muted-foreground" />
                <span>{tNav("playerDashboard")}</span>
              </Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              size="lg"
              className="h-11 rounded-xl hover:bg-muted/30 text-muted-foreground hover:text-foreground px-4 text-xs font-semibold"
            >
              <Link href="/join">
                <QrCode className="size-4 me-2 text-muted-foreground" />
                <span>{t("modules.joinTitle")}</span>
              </Link>
            </Button>
          </div>
        </section>

        {/* The 4 Product Surfaces - Unified Architectural Grid with Rounded-xl Boundary */}
        <section className="flex flex-col gap-6">
          <div className="grid grid-cols-1 md:grid-cols-2 rounded-xl border border-border/40 bg-card/10 overflow-hidden">
            {modules.map((module, idx) => {
              const Icon = module.icon;
              const Illustration = module.illustration;
              return (
                <Link
                  key={module.title}
                  href={module.href}
                  className={cn(
                    "group flex flex-col justify-between gap-6 p-7 sm:p-9 transition-colors hover:bg-muted/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                    idx > 0 && "border-t border-border/40",
                    idx % 2 === 0 && "md:border-r md:border-border/40",
                    idx < 2 && "md:border-t-0",
                    idx >= 2 && "md:border-t md:border-border/40"
                  )}
                >
                  <div className="flex flex-col gap-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-2.5">
                        <TooltipGuide content={module.tooltip} side="right">
                          <span className="inline-flex items-center cursor-help">
                            <Icon className={cn("size-6 transition-colors", module.iconColor)} />
                          </span>
                        </TooltipGuide>
                        <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground/70 font-semibold">
                          {module.badge}
                        </span>
                      </div>
                      <ArrowRight className="size-4 text-muted-foreground/50 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-primary mt-0.5" />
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

                  {/* Feature Abstract SVG Schematic Illustration (Zero Literal Text) */}
                  <div className="w-full h-36 sm:h-40 rounded-lg border border-border/30 bg-background/40 overflow-hidden p-2 flex items-center justify-center transition-colors group-hover:border-border/60">
                    <Illustration />
                  </div>

                  <div className="pt-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary/80 transition-colors group-hover:text-primary">
                      {tCommon("launch")}
                      <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* The Mission: From Pub Chaos to Broadcast-Grade Tournaments */}
        <section className="flex flex-col gap-8 pt-8 border-t border-border/40">
          <div className="flex flex-col items-center text-center gap-2.5 max-w-2xl mx-auto">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              {t("mission.tagline")}
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-foreground">
              {t("mission.heading")}
            </h2>
          </div>

          {/* Problem vs Solution Comparative Grid with Harmonic Split Artwork */}
          <div className="relative rounded-xl border border-border/40 divide-y md:divide-y-0 md:grid md:grid-cols-2 md:divide-x divide-border/40 bg-card/10 overflow-hidden">
            <MissionBackgroundArtwork />

            {/* The Problem */}
            <div className="relative z-10 flex flex-col gap-4 p-7 sm:p-10">
              <div className="flex items-center gap-3">
                <TooltipGuide content={t("mission.problemTitle")} side="top">
                  <span className="inline-flex items-center cursor-help">
                    <AlertCircle className="size-5 text-destructive shrink-0" />
                  </span>
                </TooltipGuide>
                <h3 className="text-lg sm:text-xl font-bold text-foreground">
                  {t("mission.problemTitle")}
                </h3>
              </div>
              <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
                {t("mission.problemDesc")}
              </p>
            </div>

            {/* The Solution */}
            <div className="relative z-10 flex flex-col gap-4 p-7 sm:p-10 bg-primary/[0.02]">
              <div className="flex items-center gap-3">
                <TooltipGuide content={t("mission.solutionTitle")} side="top">
                  <span className="inline-flex items-center cursor-help">
                    <CheckCircle2 className="size-5 text-primary shrink-0" />
                  </span>
                </TooltipGuide>
                <h3 className="text-lg sm:text-xl font-bold text-foreground">
                  {t("mission.solutionTitle")}
                </h3>
              </div>
              <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
                {t("mission.solutionDesc")}
              </p>
            </div>
          </div>

          {/* 3 Pillars Flat Divider Grid with Rounded-xl Boundary */}
          <div className="rounded-xl border border-border/40 divide-y md:divide-y-0 md:grid md:grid-cols-3 md:divide-x divide-border/40 bg-card/5 overflow-hidden">
            {pillars.map((pillar) => {
              const PillarIcon = pillar.icon;
              return (
                <div key={pillar.title} className="p-6 sm:p-8 flex flex-col gap-3">
                  <div className="flex items-center gap-2.5">
                    <TooltipGuide content={pillar.title} side="top">
                      <span className="inline-flex items-center cursor-help">
                        <PillarIcon className="size-5 text-muted-foreground shrink-0" />
                      </span>
                    </TooltipGuide>
                    <h4 className="text-sm font-bold tracking-tight text-foreground">
                      {pillar.title}
                    </h4>
                  </div>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    {pillar.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Storytelling Workflow: From Setup to the Final Dart */}
        <section className="flex flex-col gap-8 pt-8 border-t border-border/40">
          <div className="flex flex-col items-center text-center gap-2.5 max-w-2xl mx-auto">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              {t("workflow.tagline")}
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-foreground">
              {t("workflow.heading")}
            </h2>
          </div>

          <div className="relative rounded-xl border border-border/40 divide-y md:divide-y-0 md:grid md:grid-cols-3 md:divide-x divide-border/40 bg-card/10 overflow-hidden">
            <WorkflowBackgroundArtwork />
            {workflowSteps.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.number}
                  className="relative z-10 flex flex-col justify-between gap-8 p-7 sm:p-10"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-3xl sm:text-4xl font-black text-muted-foreground/30">
                      {step.number}
                    </span>
                    <TooltipGuide content={`Stage ${step.number}: ${step.title}`} side="top">
                      <span className="cursor-help text-muted-foreground inline-flex items-center">
                        <Icon className="size-5" />
                      </span>
                    </TooltipGuide>
                  </div>

                  <div className="flex flex-col gap-2">
                    <h3 className="text-lg font-bold tracking-tight text-foreground">
                      {step.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {step.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Balanced Platform: Built for Both Organizers and Players */}
        <section className="flex flex-col gap-8 pt-8 border-t border-border/40">
          <div className="flex flex-col items-center text-center gap-2.5 max-w-2xl mx-auto">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              {t("roles.tagline")}
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-foreground">
              {t("roles.heading")}
            </h2>
          </div>

          <div className="relative rounded-xl border border-border/40 divide-y md:divide-y-0 md:grid md:grid-cols-2 md:divide-x divide-border/40 bg-card/10 overflow-hidden">
            <RolesBackgroundArtwork />

            {/* For Organizers */}
            <div className="relative z-10 flex flex-col justify-between gap-8 p-7 sm:p-10">
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <TooltipGuide content={t("roles.organizerTitle")} side="top">
                    <span className="inline-flex items-center cursor-help">
                      <Trophy className="size-5 text-muted-foreground shrink-0" />
                    </span>
                  </TooltipGuide>
                  <h3 className="text-xl font-bold text-foreground">
                    {t("roles.organizerTitle")}
                  </h3>
                </div>
                <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
                  {t("roles.organizerDesc")}
                </p>
              </div>

              <div>
                <Button asChild size="sm" className="h-9 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold ps-5 pe-4">
                  <Link href="/dashboard">
                    <span>{tNav("organizerConsole")}</span>
                    <ArrowRight className="size-3.5 ms-1.5" />
                  </Link>
                </Button>
              </div>
            </div>

            {/* For Players */}
            <div className="relative z-10 flex flex-col justify-between gap-8 p-7 sm:p-10">
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <TooltipGuide content={t("roles.playerTitle")} side="top">
                    <span className="inline-flex items-center cursor-help">
                      <Users className="size-5 text-muted-foreground shrink-0" />
                    </span>
                  </TooltipGuide>
                  <h3 className="text-xl font-bold text-foreground">
                    {t("roles.playerTitle")}
                  </h3>
                </div>
                <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
                  {t("roles.playerDesc")}
                </p>
              </div>

              <div>
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-9 rounded-xl border border-border/60 hover:bg-muted/30 font-bold ps-5 pe-4"
                >
                  <Link href="/join">
                    <span>{t("modules.joinTitle")}</span>
                    <ArrowRight className="size-3.5 ms-1.5" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* Closing Action Banner - Unified Rounded-xl Boundary with Converging Radial Artwork */}
        <section className="relative rounded-xl border border-border/40 py-16 sm:py-20 bg-card/10 text-center flex flex-col items-center gap-6 px-4 overflow-hidden">
          <CtaBackgroundArtwork />
          <div className="relative z-10 flex flex-col gap-3 max-w-2xl">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
              {t("cta.heading")}
            </h2>
            <p className="text-base text-muted-foreground leading-relaxed">
              {t("cta.description")}
            </p>
          </div>

          <div className="relative z-10 flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button
              asChild
              size="lg"
              className="h-11 rounded-xl bg-primary hover:bg-primary/90 text-white ps-7 pe-6 font-bold shadow-md shadow-primary/20"
            >
              <Link href="/dashboard">
                <span>{t("cta.primaryBtn")}</span>
                <ArrowRight className="size-4 ms-2" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="h-11 rounded-xl border border-border/60 hover:bg-muted/30 text-foreground px-6 font-semibold"
            >
              <Link href="/join">
                <QrCode className="size-4 me-2 text-muted-foreground" />
                <span>{t("cta.secondaryBtn")}</span>
              </Link>
            </Button>
          </div>
        </section>
      </PageContainer>

      {/* Clean Minimalist Footer */}
      <footer className="border-t border-border/40 py-8 mt-auto bg-card/5">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">{tCommon("appName")}</span>
          <span>© {new Date().getFullYear()}</span>
        </div>
      </footer>
    </AppFrame>
  );
}
