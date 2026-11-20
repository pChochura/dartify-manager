import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getLocale } from "next-intl/server";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/ThemeProvider";
import { AppBackgroundAtmosphere } from "@/components/AppBackgroundAtmosphere";
import { Suspense } from "react";
import { NavigationProgressBar } from "@/components/NavigationProgressBar";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { FocusModalityManager } from "@/components/FocusModalityManager";
import { ActiveTournamentFloatingBar } from "@/components/ActiveTournamentFloatingBar";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { cn } from "@/lib/utils";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://www.dartos.app"),
  title: {
    default: "DartOS - Live Tournament Management",
    template: "%s | DartOS",
  },
  description: "Real-time Dart Tournament Management, Digital Scoring & Pub Display System",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "DartOS",
  },
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#dee2e7" },
    { media: "(prefers-color-scheme: dark)", color: "#1E2225" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale} suppressHydrationWarning data-focus-method="pointer" className={cn(geistSans.variable, geistMono.variable)}>
      <body className="min-h-[100dvh] flex flex-col bg-background font-sans text-foreground antialiased selection:bg-primary/30 selection:text-white relative overflow-x-clip max-w-full">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          {/* Full-app architectural background atmosphere & precision floating elements */}
          <AppBackgroundAtmosphere />
          <FocusModalityManager />
          <ServiceWorkerRegister />
          <Suspense fallback={null}>
            <NavigationProgressBar />
          </Suspense>
          <NextIntlClientProvider messages={messages} locale={locale}>
            <TooltipProvider delayDuration={150}>
              {children}
              <Suspense fallback={null}>
                <ActiveTournamentFloatingBar />
              </Suspense>
            </TooltipProvider>
          </NextIntlClientProvider>
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
