import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon,
  title,
  description,
  action,
  size = "default",
  className,
}: {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  size?: "default" | "compact";
  className?: string;
}) {
  const isCompact = size === "compact";

  return (
    <section
      className={cn(
        "flex flex-col items-center rounded-2xl border border-dashed border-border/60 bg-card/20 backdrop-blur-xs text-center",
        isCompact ? "px-4 py-6 sm:px-6 gap-2.5" : "px-5 py-10 sm:px-8 gap-3",
        className
      )}
    >
      {icon ? (
        <div
          className={cn(
            "flex items-center justify-center text-muted-foreground",
            isCompact ? "[&_svg]:size-6" : "[&_svg]:size-8"
          )}
        >
          {icon}
        </div>
      ) : null}
      <div className={cn("flex max-w-md flex-col", isCompact ? "gap-1" : "gap-1.5")}>
        <h2 className={cn("font-semibold text-foreground", isCompact ? "text-sm" : "text-base")}>
          {title}
        </h2>
        {description ? (
          <p className={cn("leading-relaxed text-muted-foreground", isCompact ? "text-xs" : "text-sm")}>
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className={isCompact ? "pt-0.5" : "pt-1"}>{action}</div> : null}
    </section>
  );
}
