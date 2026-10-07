import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { 
  Trophy, 
  Tv, 
  Smartphone, 
  QrCode, 
  CheckCircle2, 
  Database, 
  Wifi,
  LogIn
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
      color: "from-amber-500/20 to-orange-500/10 border-amber-500/30 text-amber-400",
    },
    {
      title: t("modules.joinTitle"),
      description: t("modules.joinDesc"),
      href: "/join",
      icon: QrCode,
      badge: t("modules.joinBadge"),
      color: "from-emerald-500/20 to-teal-500/10 border-emerald-500/30 text-emerald-400",
    },
    {
      title: t("modules.scorerTitle"),
      description: t("modules.scorerDesc"),
      href: "/scorer",
      icon: Smartphone,
      badge: t("modules.scorerBadge"),
      color: "from-rose-500/20 to-pink-500/10 border-rose-500/30 text-rose-400",
    },
    {
      title: t("modules.tvTitle"),
      description: t("modules.tvDesc"),
      href: "/tv",
      icon: Tv,
      badge: t("modules.tvBadge"),
      color: "from-cyan-500/20 to-blue-500/10 border-cyan-500/30 text-cyan-400",
    },
  ];

  return (
    <div className="flex flex-col min-h-screen">
      {/* Top Navigation */}
      <header className="border-b border-zinc-800/80 bg-zinc-950/70 backdrop-blur sticky top-0 z-50 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-600 to-amber-600 flex items-center justify-center font-bold text-white shadow-lg shadow-rose-950/50">
            🎯
          </div>
          <div>
            <h1 className="font-bold tracking-tight text-lg text-zinc-100 flex items-center gap-2">
              {tCommon("appName")}
              <span className="text-[10px] tracking-wider uppercase font-semibold bg-rose-500/10 border border-rose-500/30 text-rose-400 px-2 py-0.5 rounded-full">
                {tCommon("manager")}
              </span>
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <LanguageSwitcher />

          <Link
            href="/auth/login"
            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 transition-colors"
          >
            <LogIn className="w-3.5 h-3.5 text-zinc-400" />
            <span>{tNav("signIn")}</span>
          </Link>

          <div className="hidden sm:flex items-center gap-2 text-xs bg-zinc-900 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-full">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <Database className="w-3.5 h-3.5 text-zinc-400" />
            <span>{tNav("supabaseConnected")}</span>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-12 flex flex-col gap-12">
        <div className="flex flex-col gap-4 text-center items-center max-w-2xl mx-auto pt-6">
          <div className="inline-flex items-center gap-2 text-xs font-medium px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400">
            <Wifi className="w-3.5 h-3.5 text-rose-400" />
            {t("badge")}
          </div>
          <h2 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-zinc-100">
            {t("titlePrefix")}{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-rose-500 to-amber-400">
              {t("titleHighlight")}
            </span>
            .
          </h2>
          <p className="text-zinc-400 text-base sm:text-lg">
            {t("description")}
          </p>
        </div>

        {/* Modules Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {modules.map((module) => {
            const Icon = module.icon;
            return (
              <div
                key={module.title}
                className="relative group p-6 rounded-2xl bg-zinc-900/60 border border-zinc-800/80 hover:border-zinc-700 transition-all flex flex-col justify-between gap-6"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div className={`p-3 rounded-xl border bg-gradient-to-br ${module.color}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700/60">
                      {module.badge}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-zinc-100 group-hover:text-rose-400 transition-colors">
                    {module.title}
                  </h3>
                  <p className="text-sm text-zinc-400 leading-relaxed">
                    {module.description}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-zinc-800/60">
                  <span className="text-xs text-zinc-500 font-mono">{tCommon("ready")}</span>
                  <Link
                    href={module.href}
                    className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors"
                  >
                    {tCommon("launch")}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        {/* Infrastructure & Status Cards */}
        <div className="p-6 rounded-2xl bg-zinc-900/40 border border-zinc-800/60 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-zinc-200">{t("infraTitle")}</h4>
              <p className="text-xs text-zinc-500">{t("infraDesc")}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
            <span>Next.js 14 App Router</span>
            <span>•</span>
            <span>TypeScript</span>
            <span>•</span>
            <span>Tailwind CSS</span>
          </div>
        </div>
      </main>

      <footer className="border-t border-zinc-800/80 py-6 text-center text-xs text-zinc-500">
        {t("footer")}
      </footer>
    </div>
  );
}
