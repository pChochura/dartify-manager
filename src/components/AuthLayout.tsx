import type { ReactNode } from "react";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { BrandLink } from "@/components/AppLayout";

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
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-8 sm:px-6">
      <Card className="w-full max-w-md border-border/70 bg-card shadow-xl">
        <div className="flex flex-col gap-6 p-6 sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <BrandLink />
            <LanguageSwitcher />
          </div>
          {illustration}
          <div className="flex flex-col gap-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
            {description ? <p className="text-sm leading-relaxed text-muted-foreground">{description}</p> : null}
          </div>
        </div>
        <CardContent className="flex flex-col gap-5 px-6 pb-6 pt-0 sm:px-8 sm:pb-8">
          {children}
        </CardContent>
        {footer ? (
          <CardFooter className="justify-center border-t border-border/70 px-6 py-4 text-sm text-muted-foreground sm:px-8">
            {footer}
          </CardFooter>
        ) : null}
      </Card>
    </main>
  );
}
