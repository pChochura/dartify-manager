import Link from "next/link";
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
    <div className={cn("flex min-h-screen flex-col bg-transparent text-foreground antialiased relative z-10", className)}>
      {children}
    </div>
  );
}

export function BrandLink({
  href = "/",
  label = "Dartify",
  icon = "🎯",
}: {
  href?: string;
  label?: string;
  icon?: ReactNode;
}) {
  return (
    <Link href={href} className="inline-flex min-w-0 items-center gap-2.5 font-bold tracking-tight text-foreground">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-sm text-primary-foreground shadow-sm">
        {icon}
      </span>
      <span className="truncate text-lg">{label}</span>
    </Link>
  );
}

export function AppHeader({
  children,
  brand,
  context,
  className,
}: {
  children?: ReactNode;
  brand?: ReactNode;
  context?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-md", className)}>
      <div className="mx-auto flex min-h-16 w-full max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          {brand ?? <BrandLink />}
          {context ? <div className="hidden min-w-0 items-center gap-3 truncate text-sm text-muted-foreground sm:flex">{context}</div> : null}
        </div>
        {children ? <div className="ml-auto flex shrink-0 items-center gap-2">{children}</div> : null}
      </div>
    </header>
  );
}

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
    <main className={cn("mx-auto flex w-full flex-1 flex-col gap-8 px-4 py-8 sm:px-6 md:py-10", width, className)}>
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
