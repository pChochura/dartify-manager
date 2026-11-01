import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

/**
 * Standard badge surface. In Dartify, badges use subtle borders with faint tints and high-contrast
 * foreground text. Solid saturated badges are disallowed to avoid WCAG contrast failures.
 * Prefer `StatusBadge` from `@/components/StatusBadge` for state indicators.
 */
const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-full border px-2.5 py-0.5 text-center text-xs font-semibold leading-tight select-none transition-colors",
  {
    variants: {
      variant: {
        outline: "border-border/70 bg-muted/20 text-foreground",
        neutral: "border-border/70 bg-muted/20 text-foreground",
        brand: "border-primary/60 bg-primary/10 text-foreground",
        danger: "border-destructive/60 bg-destructive/10 text-foreground",
        /** @deprecated use `neutral` or `outline` */
        default: "border-border/70 bg-muted/20 text-foreground",
        /** @deprecated use `neutral` or `outline` */
        secondary: "border-border/70 bg-muted/20 text-foreground",
        /** @deprecated use `danger` */
        destructive: "border-destructive/60 bg-destructive/10 text-foreground",
      },
    },
    defaultVariants: {
      variant: "outline",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export interface CountBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  count: number | string
}

/**
 * High-contrast numerical count badge for tabs, filters, and chips.
 */
function CountBadge({ count, className, ...props }: CountBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full text-[11px] font-mono font-bold leading-none bg-muted/40 text-foreground/80 border border-border/40 select-none",
        className
      )}
      {...props}
    >
      {count}
    </span>
  )
}

export { Badge, CountBadge, badgeVariants }
