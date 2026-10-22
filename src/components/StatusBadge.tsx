import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

const tones = {
  positive:
    "border-emerald-600/30 bg-emerald-500/10 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 font-semibold",
  attention:
    "border-amber-600/30 bg-amber-500/10 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300 font-semibold",
  information:
    "border-sky-600/30 bg-sky-500/10 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300 font-semibold",
  brand:
    "border-primary/40 bg-primary/10 text-primary font-semibold",
  danger:
    "border-destructive/40 bg-destructive/10 text-destructive font-semibold",
  neutral:
    "border-border/80 bg-muted/50 text-foreground/80 dark:text-muted-foreground font-medium",
} as const;

export function StatusBadge({
  children,
  tone = "neutral",
  live = false,
  className,
}: {
  children: ReactNode;
  tone?: keyof typeof tones;
  live?: boolean;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "inline-flex items-center justify-center gap-1.5 px-2.5 py-1 text-xs font-semibold leading-tight text-center max-w-full shrink-0 select-none",
        tones[tone],
        className
      )}
    >
      {live ? <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" /> : null}
      {typeof children === "string" || typeof children === "number" ? (
        <span className="line-clamp-2 leading-tight">{children}</span>
      ) : (
        children
      )}
    </Badge>
  );
}

export function getTournamentStatusTone(status: string): keyof typeof tones {
  switch (status) {
    case "open":
      return "positive";
    case "in_progress":
      return "positive";
    case "cancelled":
      return "danger";
    case "completed":
    default:
      return "neutral";
  }
}
