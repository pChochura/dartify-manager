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
          "flex h-10 w-full file:border-0 file:bg-transparent file:text-sm file:font-medium rounded-xl border border-border/60 bg-muted/20 px-3.5 py-2 text-base sm:text-sm text-foreground placeholder:text-muted-foreground/70 outline-none focus:outline-none focus-visible:outline-none focus:border-primary focus-visible:border-primary focus:ring-1 focus:ring-primary/40 focus-visible:ring-1 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50 transition-colors aria-[invalid=true]:border-destructive aria-[invalid=true]:focus:ring-destructive/40",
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
