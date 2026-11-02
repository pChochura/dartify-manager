import * as React from "react"
import { cn } from "@/lib/utils"

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>

/** Single-line text field. Shares its surface with `Textarea`. */
const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full file:border-0 file:bg-transparent file:text-sm file:font-medium rounded-control border border-border/60 bg-field px-3.5 py-2 text-base sm:text-sm text-field-foreground placeholder:text-muted-foreground outline-none transition-colors",
          "focus:border-foreground/40 focus:ring-1 focus:ring-foreground/15 focus-visible:outline-none focus-visible:border-foreground/40 focus-visible:ring-1 focus-visible:ring-foreground/15",
          "hover:border-border",
          "disabled:cursor-not-allowed disabled:bg-muted/30 disabled:opacity-60",
          "aria-[invalid=true]:border-destructive aria-[invalid=true]:focus:border-destructive aria-[invalid=true]:focus:ring-destructive/40 aria-[invalid=true]:focus-visible:border-destructive aria-[invalid=true]:focus-visible:ring-destructive/40",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }
