import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Card, 
  CardHeader, 
  CardTitle, 
  CardDescription, 
  CardFooter 
} from "@/components/ui/card";
import { 
  Trophy, 
  Tv, 
  Smartphone, 
  QrCode, 
  CheckCircle2, 
  Database, 
  Wifi, 
  LogIn, 
  ArrowRight,
  Flame
} from "lucide-react";

export default async function Home() {
  const t = await getTranslations("Home");
  const tNav = await getTranslations("Nav");
  const tCommon = await getTranslations("Common");

  const modules = [
    {
      title: t("modules.dashboardTitle"),
      description: t("modules.dashboardDesc"),
      href: "/dashboard",
      icon: Trophy,
      badge: t("modules.dashboardBadge"),
      accent: "from-amber-500/20 to-orange-500/10 border-amber-500/30 text-amber-400",
    },
    {
      title: t("modules.joinTitle"),
      description: t("modules.joinDesc"),
      href: "/join",
      icon: QrCode,
      badge: t("modules.joinBadge"),
      accent: "from-emerald-500/20 to-teal-500/10 border-emerald-500/30 text-emerald-400",
    },
    {
      title: t("modules.scorerTitle"),
      description: t("modules.scorerDesc"),
      href: "/scorer",
      icon: Smartphone,
      badge: t("modules.scorerBadge"),
      accent: "from-rose-500/20 to-pink-500/10 border-rose-500/30 text-rose-400",
    },
    {
      title: t("modules.tvTitle"),
      description: t("modules.tvDesc"),
      href: "/tv",
      icon: Tv,
      badge: t("modules.tvBadge"),
      accent: "from-cyan-500/20 to-blue-500/10 border-cyan-500/30 text-cyan-400",
    },
  ];

  return (
    <div className="flex flex-col min-h-screen relative overflow-hidden bg-background text-foreground">
      {/* Background ambient glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[350px] bg-gradient-to-b from-primary/15 via-rose-500/5 to-transparent blur-3xl pointer-events-none -z-10" />

      {/* Top Navigation */}
      <header className="border-b border-border/80 bg-background/70 backdrop-blur-md sticky top-0 z-50 px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary via-rose-600 to-amber-600 flex items-center justify-center font-bold text-white shadow-lg shadow-primary/20">
            🎯
          </div>
          <div>
            <h1 className="font-bold tracking-tight text-lg flex items-center gap-2">
              {tCommon("appName")}
              <Badge variant="outline" className="border-primary/30 text-primary bg-primary/10 font-semibold tracking-wider uppercase text-[10px] py-0 px-2">
                {tCommon("manager")}
              </Badge>
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <LanguageSwitcher />

          <Button asChild size="sm" variant="outline" className="gap-1.5 shadow-xs">
            <Link href="/auth/login">
              <LogIn className="w-3.5 h-3.5" />
              <span>{tNav("signIn")}</span>
            </Link>
          </Button>

          <div className="hidden sm:inline-flex items-center gap-2 text-xs border border-border bg-card/60 px-3 py-1.5 rounded-full shadow-xs">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <Database className="w-3.5 h-3.5 text-muted-foreground" />
            <span className="text-muted-foreground">{tNav("supabaseConnected")}</span>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-12 flex flex-col gap-12">
        <div className="flex flex-col gap-5 text-center items-center max-w-3xl mx-auto pt-6">
          <Badge variant="secondary" className="px-3.5 py-1 gap-1.5 border border-border text-muted-foreground font-medium shadow-xs">
            <Wifi className="w-3.5 h-3.5 text-primary" />
            {t("badge")}
          </Badge>

          <h2 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.1]">
            {t("titlePrefix")}{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-rose-500 to-amber-400">
              {t("titleHighlight")}
            </span>
            .
          </h2>

          <p className="text-muted-foreground text-base sm:text-lg max-w-xl leading-relaxed">
            {t("description")}
          </p>

          <div className="flex items-center gap-3 pt-2">
            <Button asChild size="lg" className="bg-gradient-to-r from-primary to-rose-600 hover:from-primary/90 hover:to-rose-500 text-white font-semibold shadow-md shadow-primary/20 gap-2">
              <Link href="/dashboard">
                <Flame className="w-4 h-4" />
                {tNav("organizerConsole")}
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/join">
                <QrCode className="w-4 h-4 mr-2" />
                {t("modules.joinTitle")}
              </Link>
            </Button>
          </div>
        </div>

        {/* Modules Grid with shadcn Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {modules.map((module) => {
            const Icon = module.icon;
            return (
              <Card
                key={module.title}
                className="relative group border border-border/70 bg-card/60 hover:bg-card/90 hover:border-border transition-all duration-300 shadow-sm flex flex-col justify-between overflow-hidden"
              >
                <CardHeader className="gap-4 pb-3">
                  <div className="flex items-center justify-between">
                    <div className={`p-3 rounded-xl border bg-gradient-to-br ${module.accent} shadow-sm`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <Badge variant="secondary" className="border border-border font-medium">
                      {module.badge}
                    </Badge>
                  </div>
                  <div>
                    <CardTitle className="text-xl font-bold group-hover:text-primary transition-colors">
                      {module.title}
                    </CardTitle>
                    <CardDescription className="pt-1.5 leading-relaxed">
                      {module.description}
                    </CardDescription>
                  </div>
                </CardHeader>

                <CardFooter className="flex items-center justify-between border-t border-border/50 bg-muted/20 py-3.5 px-6">
                  <span className="text-xs text-muted-foreground font-mono">{tCommon("ready")}</span>
                  <Button asChild size="sm" variant="ghost" className="gap-1.5 font-semibold group-hover:text-primary">
                    <Link href={module.href}>
                      <span>{tCommon("launch")}</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>

        {/* Infrastructure & Status Cards */}
        <Card className="border border-border/60 bg-card/40 backdrop-blur-sm p-6 shadow-xs">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold">{t("infraTitle")}</h4>
                <p className="text-xs text-muted-foreground">{t("infraDesc")}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
              <span>Next.js 14 App Router</span>
              <span>•</span>
              <span>TypeScript</span>
              <span>•</span>
              <span>shadcn/ui</span>
            </div>
          </div>
        </Card>
      </main>

      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        {t("footer")}
      </footer>
    </div>
  );
}
