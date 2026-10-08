import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

const tones = {
  positive: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  attention: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  information: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  brand: "border-primary/30 bg-primary/10 text-primary",
  danger: "border-destructive/30 bg-destructive/10 text-destructive",
  neutral: "border-border bg-muted/50 text-muted-foreground",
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
      className={cn("gap-1.5 whitespace-normal text-left font-medium", tones[tone], className)}
    >
      {live ? <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" /> : null}
      {children}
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
