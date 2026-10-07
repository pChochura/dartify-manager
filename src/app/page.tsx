import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { 
  Trophy, 
  Tv, 
  Smartphone, 
  QrCode, 
  ArrowRight,
  Sparkles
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
      iconColor: "text-amber-400 bg-amber-500/10 border-amber-500/20",
    },
    {
      title: t("modules.joinTitle"),
      description: t("modules.joinDesc"),
      href: "/join",
      icon: QrCode,
      iconColor: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    },
    {
      title: t("modules.scorerTitle"),
      description: t("modules.scorerDesc"),
      href: "/scorer",
      icon: Smartphone,
      iconColor: "text-rose-400 bg-rose-500/10 border-rose-500/20",
    },
    {
      title: t("modules.tvTitle"),
      description: t("modules.tvDesc"),
      href: "/tv",
      icon: Tv,
      iconColor: "text-sky-400 bg-sky-500/10 border-sky-500/20",
    },
  ];

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground antialiased selection:bg-primary/20 selection:text-primary">
      {/* Clean Navbar */}
      <header className="border-b border-border/60 bg-background/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-rose-600 flex items-center justify-center text-base shadow-sm group-hover:scale-105 transition-transform">
              🎯
            </div>
            <span className="font-bold text-lg tracking-tight">
              {tCommon("appName")}
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <LanguageSwitcher />

            <Button asChild size="sm" variant="default" className="rounded-xl font-medium px-4">
              <Link href="/auth/login">
                {tNav("signIn")}
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-16 md:py-24 flex flex-col gap-16">
        <div className="flex flex-col items-center text-center gap-6 max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-border/80 bg-muted/40 text-xs font-medium text-muted-foreground">
            <Sparkles className="w-3.5 h-3.5 text-primary" />
            <span>{t("badge")}</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.12]">
            {t("titlePrefix")}{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-rose-500 to-amber-500">
              {t("titleHighlight")}
            </span>
          </h1>

          <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-xl">
            {t("description")}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button asChild size="lg" className="rounded-xl px-6 font-semibold shadow-md shadow-primary/20">
              <Link href="/dashboard">
                {tNav("organizerConsole")}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="rounded-xl px-6 font-medium">
              <Link href="/join">
                {t("modules.joinTitle")}
              </Link>
            </Button>
          </div>
        </div>

        {/* Modular Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {modules.map((module) => {
            const Icon = module.icon;
            return (
              <Card
                key={module.title}
                className="group border border-border/70 hover:border-border transition-all duration-200 bg-card/60 hover:bg-card/90 flex flex-col justify-between"
              >
                <CardHeader className="p-7 pb-4 gap-4">
                  <div className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${module.iconColor} transition-transform group-hover:scale-105`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <CardTitle className="text-lg font-bold group-hover:text-primary transition-colors">
                      {module.title}
                    </CardTitle>
                    <CardDescription className="text-sm leading-relaxed">
                      {module.description}
                    </CardDescription>
                  </div>
                </CardHeader>

                <CardFooter className="p-7 pt-2 flex items-center justify-between border-t border-border/40 mt-4">
                  <span className="text-xs text-muted-foreground font-medium">
                    {tCommon("ready")}
                  </span>
                  <Button asChild variant="ghost" size="sm" className="rounded-lg text-xs font-semibold group-hover:text-primary gap-1 px-3">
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
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-border/40 py-8">
        <div className="max-w-6xl mx-auto px-6 text-center text-xs text-muted-foreground">
          {t("footer")}
        </div>
      </footer>
    </div>
  );
}
