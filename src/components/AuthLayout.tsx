'use client';

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { AppFrame, AppHeader, BrandLink } from "@/components/AppLayout";
import { Target } from "lucide-react";

export function AuthLayout({
  title,
  description,
  children,
  footer,
  illustration,
}: {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  illustration?: ReactNode;
}) {
  const tCommon = useTranslations("Common");

  return (
    <AppFrame>
      <AppHeader
        brand={
          <BrandLink
            icon={<Target className="size-5 text-white" />}
            label={tCommon("appName")}
          />
        }
      >
        <LanguageSwitcher />
      </AppHeader>

      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        <div className="w-full max-w-md rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] shadow-xs overflow-hidden flex flex-col">
          {/* Editorial Heading */}
          <div className="flex flex-col gap-1.5 px-6 pt-7 pb-2 sm:px-8 sm:pt-8 sm:pb-2">
            {illustration ? <div className="mb-2">{illustration}</div> : null}
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-[26px]">
              {title}
            </h1>
            {description ? (
              <p className="text-sm leading-relaxed text-muted-foreground">
                {description}
              </p>
            ) : null}
          </div>

          {/* Form Body */}
          <div className="flex flex-col gap-4 p-6 pt-3 sm:px-8 sm:pb-8">
            {children}
          </div>

          {/* Flat Footer with Hairline Divider */}
          {footer ? (
            <div className="border-t border-border/40 px-6 py-4 text-center text-sm text-muted-foreground sm:px-8 bg-card/10">
              {footer}
            </div>
          ) : null}
        </div>
      </main>
    </AppFrame>
  );
}
