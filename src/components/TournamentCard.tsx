import type { ReactNode } from "react";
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
    <div
      className={cn(
        "flex min-w-0 flex-col rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] transition-all duration-150 hover:border-border/80 hover:bg-card/35 select-none",
        className
      )}
    >
      <div className="flex flex-col gap-3 p-4 sm:p-5 pb-3">
        {status || identifier ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            {status}
            {identifier ? (
              <span className="max-w-full truncate font-mono text-xs text-muted-foreground">
                {identifier}
              </span>
            ) : null}
          </div>
        ) : null}

        <h3 className="min-w-0 break-words text-base font-bold tracking-tight text-foreground leading-snug">
          {title}
        </h3>

        {metadata ? (
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground/80 font-mono">
            {metadata}
          </div>
        ) : null}
      </div>

      {children ? (
        <div className="flex flex-col gap-3 px-4 py-2 sm:px-5">
          {children}
        </div>
      ) : null}

      {actions ? (
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2.5 border-t border-border/40 px-4 py-3 sm:px-5 sm:py-3.5 bg-muted/5 rounded-b-2xl">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
