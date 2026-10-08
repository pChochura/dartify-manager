import type { ReactNode } from "react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function TournamentCard({
  title,
  status,
  identifier,
  metadata,
  children,
  actions,
  className,
}: {
  title: ReactNode;
  status?: ReactNode;
  identifier?: ReactNode;
  metadata?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("flex min-w-0 flex-col", className)}>
      <CardHeader className="gap-3 p-5 pb-4 sm:p-6 sm:pb-4">
        {status || identifier ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            {status}
            {identifier ? <span className="max-w-full truncate font-mono text-xs text-muted-foreground">{identifier}</span> : null}
          </div>
        ) : null}
        <CardTitle className="min-w-0 break-words text-base font-semibold leading-snug">{title}</CardTitle>
        {metadata ? <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{metadata}</div> : null}
      </CardHeader>
      {children ? <CardContent className="flex flex-col gap-3 px-5 py-2 sm:px-6">{children}</CardContent> : null}
      {actions ? <CardFooter className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border/70 px-5 py-4 sm:px-6">{actions}</CardFooter> : null}
    </Card>
  );
}
