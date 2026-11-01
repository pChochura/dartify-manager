import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

/**
 * Badge tones are intentionally limited to three, all AA-contrast (foreground text on a
 * faint tint; colour is carried by the border only):
 *  - neutral: default. - brand: the one thing that deserves attention (e.g. in progress).
 *  - danger:  cancelled / failed. Legacy tones alias to `neutral`.
 */
const neutral = "border-border/70 bg-muted/30 text-foreground font-medium"
const tones = {
  neutral,
  brand: "border-primary/60 bg-primary/10 text-foreground font-semibold",
  danger: "border-destructive/60 bg-destructive/10 text-foreground font-semibold",
  /** @deprecated use `neutral` */
  positive: neutral,
  /** @deprecated use `neutral` */
  attention: neutral,
  /** @deprecated use `neutral` */
  information: neutral,
} as const;

export function StatusBadge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: keyof typeof tones;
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
    case "in_progress":
      return "brand";
    case "cancelled":
      return "danger";
    case "completed":
    default:
      return "neutral";
  }
}
