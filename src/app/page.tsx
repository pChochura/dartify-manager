import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Button } from "@/components/ui/button";
import { AppFrame, AppHeader, BrandLink, PageContainer } from "@/components/AppLayout";
import { 
  Trophy, 
  Tv, 
  Smartphone, 
  QrCode, 
  ArrowRight,
  Target,
  AlertCircle,
  CheckCircle2,
  Layers,
  Radio,
  Users,
  User
} from "lucide-react";

export default async function Home() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const t = await getTranslations("Home");
  const tNav = await getTranslations("Nav");
  const tCommon = await getTranslations("Common");

  const modules = [
    {
      title: t("modules.dashboardTitle"),
      description: t("modules.dashboardDesc"),
      href: "/dashboard",
      icon: Trophy,
      iconColor: "text-amber-400 bg-amber-500/15 border-amber-500/30",
    },
    {
      title: t("modules.joinTitle"),
      description: t("modules.joinDesc"),
      href: "/join",
      icon: QrCode,
      iconColor: "text-emerald-400 bg-emerald-500/15 border-emerald-500/30",
    },
    {
      title: t("modules.scorerTitle"),
      description: t("modules.scorerDesc"),
      href: "/scorer",
      icon: Smartphone,
      iconColor: "text-primary bg-primary/15 border-primary/30",
    },
    {
      title: t("modules.tvTitle"),
      description: t("modules.tvDesc"),
      href: "/tv",
      icon: Tv,
      iconColor: "text-sky-400 bg-sky-500/15 border-sky-500/30",
    },
  ];

  const workflowSteps = [
    {
      number: t("workflow.step1Number"),
      title: t("workflow.step1Title"),
      description: t("workflow.step1Desc"),
      icon: Layers,
      color: "text-amber-400 border-amber-500/30 bg-amber-500/10",
    },
    {
      number: t("workflow.step2Number"),
      title: t("workflow.step2Title"),
      description: t("workflow.step2Desc"),
      icon: Smartphone,
      color: "text-primary border-primary/30 bg-primary/10",
    },
    {
      number: t("workflow.step3Number"),
      title: t("workflow.step3Title"),
      description: t("workflow.step3Desc"),
      icon: Radio,
      color: "text-sky-400 border-sky-500/30 bg-sky-500/10",
    },
  ];

  return (
    <AppFrame className="selection:bg-primary/30 selection:text-white">
      {/* Navigation Header */}
      <AppHeader
        brand={
          <BrandLink
            icon={<Target className="size-5 text-white" />}
            label={tCommon("appName")}
          />
        }
      >
        <LanguageSwitcher />
        {user ? (
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm" className="rounded-full px-3 text-xs font-bold gap-1.5 hidden sm:inline-flex">
              <Link href="/player">
                <User className="size-3.5 text-primary" />
                <span>{tNav("playerDashboard")}</span>
              </Link>
            </Button>
            <Button asChild size="sm" className="rounded-full px-4 text-xs font-bold shadow-sm">
              <Link href="/dashboard">{tNav("dashboard")}</Link>
            </Button>
          </div>
        ) : (
          <Button asChild size="sm" className="rounded-full px-4 text-xs font-bold shadow-sm">
            <Link href="/auth/login">{tNav("signIn")}</Link>
          </Button>
        )}
      </AppHeader>

      <PageContainer className="gap-16 py-10 md:gap-24 md:py-20">
        {/* Editorial Storytelling Hero */}
        <section className="flex flex-col items-center text-center gap-6 max-w-3xl mx-auto">
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight leading-[1.08] text-foreground">
            {t("titlePrefix")}{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-red-500 to-amber-500">
              {t("titleHighlight")}
            </span>
          </h1>

          <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-2xl font-normal">
            {t("description")}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button
              asChild
              size="lg"
              className="rounded-full bg-primary hover:bg-primary/90 text-white px-8 py-3.5 font-bold shadow-lg shadow-primary/25 transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <Link href="/dashboard">
                {tNav("organizerConsole")}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="rounded-full border-2 border-secondary bg-secondary/20 hover:bg-secondary/40 text-foreground px-8 py-3.5 font-semibold transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <Link href="/join">
                {t("modules.joinTitle")}
              </Link>
            </Button>
          </div>
        </section>

        {/* The 4 Product Surfaces with Complete Descriptions */}
        <section className="flex flex-col gap-6">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {modules.map((module) => {
              const Icon = module.icon;
              return (
                <Link
                  key={module.title}
                  href={module.href}
                  className="group flex flex-col justify-between gap-4 rounded-2xl border-2 border-secondary/60 bg-card p-6 sm:p-7 transition-all duration-200 hover:border-primary hover:bg-card/90 hover:shadow-xl hover:shadow-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className={`size-12 rounded-xl border flex items-center justify-center shrink-0 ${module.iconColor} transition-transform duration-200 group-hover:scale-105 shadow-sm`}>
                      <Icon className="size-6" />
                    </div>
                    <ArrowRight className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1 group-hover:text-primary mt-1" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <h2 className="text-xl font-bold tracking-tight text-foreground transition-colors group-hover:text-primary">
                      {module.title}
                    </h2>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {module.description}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* The Mission: From Pub Chaos to Broadcast-Grade Tournaments */}
        <section className="flex flex-col gap-8 pt-6 border-t border-border/50">
          <div className="flex flex-col items-center text-center gap-3 max-w-2xl mx-auto">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              {t("mission.tagline")}
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-foreground">
              {t("mission.heading")}
            </h2>
          </div>

          {/* Problem vs Solution Side-by-Side */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* The Problem */}
            <div className="flex flex-col gap-3.5 rounded-2xl border-2 border-secondary/60 bg-card p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl border border-destructive/30 bg-destructive/15 flex items-center justify-center text-destructive">
                  <AlertCircle className="size-5" />
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-foreground">
                  {t("mission.problemTitle")}
                </h3>
              </div>
              <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
                {t("mission.problemDesc")}
              </p>
            </div>

            {/* The Solution */}
            <div className="flex flex-col gap-3.5 rounded-2xl border-2 border-primary/50 bg-card p-6 sm:p-8 shadow-lg shadow-primary/5">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl border border-primary/30 bg-primary/15 flex items-center justify-center text-primary">
                  <CheckCircle2 className="size-5" />
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-foreground">
                  {t("mission.solutionTitle")}
                </h3>
              </div>
              <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
                {t("mission.solutionDesc")}
              </p>
            </div>
          </div>
        </section>

        {/* Storytelling Workflow: From Setup to the Final Dart */}
        <section className="flex flex-col gap-8 pt-6 border-t border-border/50">
          <div className="flex flex-col items-center text-center gap-3 max-w-2xl mx-auto">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              {t("workflow.tagline")}
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-foreground">
              {t("workflow.heading")}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {workflowSteps.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.number}
                  className="relative flex flex-col justify-between gap-6 rounded-2xl border-2 border-secondary/60 bg-card p-6 sm:p-7"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-3xl font-black text-primary/70">
                      {step.number}
                    </span>
                    <div className={`size-10 rounded-xl border flex items-center justify-center ${step.color}`}>
                      <Icon className="size-5" />
                    </div>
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
        <section className="flex flex-col gap-8 pt-6 border-t border-border/50">
          <div className="flex flex-col items-center text-center gap-3 max-w-2xl mx-auto">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              {t("roles.tagline")}
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-foreground">
              {t("roles.heading")}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* For Organizers */}
            <div className="flex flex-col justify-between gap-5 rounded-2xl border-2 border-secondary/60 bg-card p-6 sm:p-8">
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-xl border border-amber-500/30 bg-amber-500/15 flex items-center justify-center text-amber-400">
                    <Trophy className="size-5" />
                  </div>
                  <h3 className="text-xl font-bold text-foreground">
                    {t("roles.organizerTitle")}
                  </h3>
                </div>
                <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
                  {t("roles.organizerDesc")}
                </p>
              </div>

              <div>
                <Button asChild size="sm" className="rounded-full bg-primary hover:bg-primary/90 text-white font-bold px-6">
                  <Link href="/dashboard">
                    <span>{tNav("organizerConsole")}</span>
                    <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                  </Link>
                </Button>
              </div>
            </div>

            {/* For Players */}
            <div className="flex flex-col justify-between gap-5 rounded-2xl border-2 border-secondary/60 bg-card p-6 sm:p-8">
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-xl border border-emerald-500/30 bg-emerald-500/15 flex items-center justify-center text-emerald-400">
                    <Users className="size-5" />
                  </div>
                  <h3 className="text-xl font-bold text-foreground">
                    {t("roles.playerTitle")}
                  </h3>
                </div>
                <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
                  {t("roles.playerDesc")}
                </p>
              </div>

              <div>
                <Button asChild variant="outline" size="sm" className="rounded-full border-2 border-secondary hover:bg-secondary/40 font-bold px-6">
                  <Link href="/join">
                    <span>{t("modules.joinTitle")}</span>
                    <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* Closing Action Banner */}
        <section className="rounded-3xl border-2 border-primary/40 bg-gradient-to-br from-card via-card to-primary/10 p-8 sm:p-12 text-center flex flex-col items-center gap-6 shadow-xl">
          <div className="flex flex-col gap-3 max-w-2xl">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
              {t("cta.heading")}
            </h2>
            <p className="text-base text-muted-foreground leading-relaxed">
              {t("cta.description")}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button
              asChild
              size="lg"
              className="rounded-full bg-primary hover:bg-primary/90 text-white px-8 py-3.5 font-bold shadow-lg shadow-primary/25 transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <Link href="/dashboard">
                {t("cta.primaryBtn")}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="rounded-full border-2 border-secondary bg-secondary/20 hover:bg-secondary/40 text-foreground px-8 py-3.5 font-semibold transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <Link href="/join">
                {t("cta.secondaryBtn")}
              </Link>
            </Button>
          </div>
        </section>
      </PageContainer>

      {/* Clean Footer */}
      <footer className="border-t border-border/50 py-8 mt-auto bg-card/30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <span className="font-bold text-foreground">{tCommon("appName")}</span>
            <span>•</span>
            <span>{t("footer")}</span>
          </div>
          <div>
            <span>{t("infraDesc")}</span>
          </div>
        </div>
      </footer>
    </AppFrame>
  );
}
