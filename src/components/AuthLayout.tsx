import type { ReactNode } from "react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { BrandLink } from "@/components/AppLayout";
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
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8 sm:px-6 relative z-10">
      <div className="w-full max-w-md rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] shadow-xs overflow-hidden flex flex-col">
        {/* Flat Top Bar: Brand + Equal-Height Language Switcher */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-border/40 bg-card/10">
          <BrandLink icon={<Target className="size-5 text-white" />} />
          <LanguageSwitcher />
        </div>

        {/* Editorial Heading */}
        <div className="flex flex-col gap-1.5 px-6 pt-6 pb-2 sm:px-8 sm:pt-7 sm:pb-2">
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
  );
}
