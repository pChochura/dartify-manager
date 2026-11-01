import * as React from "react"
import { cn } from "@/lib/utils"
import { ChevronDown } from "@/components/icons"

export type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement>

/**
 * Standard native select input matching the Input/Textarea surface.
 * Wrapped with a relative container rendering a bare ChevronDown indicator.
 */
const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, children, disabled, ...props }, ref) => {
    return (
      <div className="relative w-full">
        <select
          ref={ref}
          disabled={disabled}
          className={cn(
            "flex h-10 w-full appearance-none rounded-xl border border-border/60 bg-muted/20 px-3.5 py-2 pe-9 text-base sm:text-sm text-foreground outline-none transition-colors",
            "focus:border-primary focus:ring-1 focus:ring-primary/40 focus-visible:outline-none focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary/40",
            "disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer",
            "aria-[invalid=true]:border-destructive aria-[invalid=true]:focus:ring-destructive/40 aria-[invalid=true]:focus-visible:ring-destructive/40",
            className
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
      </div>
    )
  }
)
Select.displayName = "Select"

export { Select }
