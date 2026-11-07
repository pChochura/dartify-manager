import React, { type ComponentType, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface PageHeaderProps {
  /** Primary page title */
  title: ReactNode;
  /** Optional secondary explanatory text */
  description?: ReactNode;
  /**
   * Optional bare semantic icon element (e.g. `<Trophy />`, `<Shield />`).
   * Rendered bare (20px, text-muted-foreground) without decorative boxes.
   */
  icon?: ReactNode | ComponentType<{ className?: string }>;
  /**
   * Optional category/context eyebrow above title.
   * Guardrail: Never repeat the AppHeader context string or back button label.
   */
  eyebrow?: ReactNode;
  /** Optional badge placed inline next to title (e.g. clone draft badge, public tag) */
  badge?: ReactNode;
  /** Top-right primary/secondary actions (standard h-9 or h-8 buttons) */
  actions?: ReactNode;
  /** Whether to render a hairline divider underneath (standard on form/settings/editorial pages) */
  divided?: boolean;
  className?: string;
}

export function PageHeader({
  title,
  description,
  icon,
  eyebrow,
  badge,
  actions,
  divided = false,
  className,
}: PageHeaderProps) {
  let renderedIcon: ReactNode = null;
  if (icon) {
    if (React.isValidElement(icon)) {
      renderedIcon = icon;
    } else if (typeof icon === "function" || (typeof icon === "object" && icon !== null && "$$typeof" in icon)) {
      const IconComponent = icon as ComponentType<{ className?: string }>;
      renderedIcon = <IconComponent />;
    } else {
      renderedIcon = icon as ReactNode;
    }
  }

  return (
    <header
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6",
        divided && "pb-6 border-b border-border/40",
        className
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        {renderedIcon ? (
          <span
            aria-hidden="true"
            className="pt-1 sm:pt-1.5 shrink-0 text-muted-foreground [&_svg]:size-5 [&_svg]:shrink-0"
          >
            {renderedIcon}
          </span>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          {eyebrow ? (
            <div className="text-xs font-semibold text-muted-foreground">
              {eyebrow}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              {title}
            </h1>
            {badge ? <div className="shrink-0">{badge}</div> : null}
          </div>

          {description ? (
            <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
      </div>

      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2 self-start sm:self-center">
          {actions}
        </div>
      ) : null}
    </header>
  );
}
