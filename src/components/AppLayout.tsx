import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function AppFrame({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-h-[100dvh] flex-col bg-transparent text-foreground antialiased relative z-10 w-full max-w-full min-w-0 overflow-x-clip pb-safe pl-safe pr-safe", className)}>
      {children}
    </div>
  );
}

export { BrandLink, AppHeader, type AppHeaderProps } from "./AppHeader";
export { DartifyLogo, type DartifyLogoProps } from "./DartifyLogo";
export { AppFooter } from "./AppFooter";

export function PageContainer({
  children,
  className,
  width = "max-w-6xl",
}: {
  children: ReactNode;
  className?: string;
  width?: "max-w-xl" | "max-w-4xl" | "max-w-5xl" | "max-w-6xl";
}) {
  return (
    <main className={cn("mx-auto flex w-full max-w-full min-w-0 flex-1 flex-col gap-8 px-4 py-8 sm:px-6 md:py-10", width, className)}>
      {children}
    </main>
  );
}

export function PageHeading({
  title,
  description,
  eyebrow,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6", className)}>
      <div className="flex min-w-0 flex-col gap-2">
        {eyebrow ? <div className="text-xs font-semibold text-muted-foreground">{eyebrow}</div> : null}
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{title}</h1>
        {description ? <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto">{actions}</div> : null}
    </div>
  );
}
