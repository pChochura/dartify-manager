import * as React from "react"
import { cn } from "@/lib/utils"

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>

/** Multi-line text field. Same surface as `Input`; wrap with `<Field>` for label/hint/error. */
const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "flex min-h-[96px] w-full py-2.5 rounded-control border border-border/60 bg-field px-3.5 py-2 text-base sm:text-sm text-field-foreground placeholder:text-muted-foreground outline-none transition-colors resize-y",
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
Textarea.displayName = "Textarea"

export { Textarea }
