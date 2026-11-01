import * as React from "react"
import { cn } from "@/lib/utils"

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>

/** Multi-line text field. Same surface as `Input`; wrap with `<Field>` for label/hint/error. */
const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "flex min-h-[96px] w-full py-2.5 rounded-xl border border-border/60 bg-muted/20 px-3.5 py-2 text-base sm:text-sm text-foreground placeholder:text-muted-foreground/70 outline-none focus:outline-none focus-visible:outline-none focus:border-primary focus-visible:border-primary focus:ring-1 focus:ring-primary/40 focus-visible:ring-1 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50 transition-colors aria-[invalid=true]:border-destructive aria-[invalid=true]:focus:ring-destructive/40 resize-y",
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
