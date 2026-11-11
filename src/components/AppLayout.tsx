import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { PageHeader, type PageHeaderProps } from "./PageHeader";

export function AppFrame({
  children,
  className,
  safeBottom = false,
}: {
  children: ReactNode;
  className?: string;
  safeBottom?: boolean;
}) {
  return (
    <div className={cn("flex min-h-[100dvh] flex-1 flex-col bg-transparent text-foreground antialiased relative z-10 w-full max-w-full min-w-0 overflow-x-clip pl-safe pr-safe", safeBottom && "pb-safe", className)}>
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

export { PageHeader, type PageHeaderProps };

/**
 * @deprecated Use `PageHeader` instead
 */
export function PageHeading(props: PageHeaderProps) {
  return <PageHeader {...props} />;
}
