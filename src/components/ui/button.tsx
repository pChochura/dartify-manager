"use client";

import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { CelebrationBurst } from "@/components/ui/celebration"

/**
 * Button specification (see docs/DESIGN_SYSTEM.md §5)
 *  - primary   (`default`): filled red, white text, WCAG AA (>= 4.5:1) via `primary-solid`.
 *  - secondary (`outline`): white/card surface with outline.
 *  - tertiary  (`ghost`):   text only; use ONLY when no other option fits (e.g. icon buttons, inline links).
 * Legacy aliases (`destructive`, `secondary`, `link`) resolve to the three looks above.
 * Heights are fixed so adjacent controls always line up: sm = 32px, default = 36px, lg = 44px (touch).
 */
const primaryLook =
  "bg-primary-solid text-primary-foreground hover:bg-primary-solid/90"
const secondaryLook =
  "border border-border bg-card text-foreground hover:bg-muted/40 hover:border-border"
const tertiaryLook =
  "text-muted-foreground hover:bg-muted/40 hover:text-foreground"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control text-sm font-semibold ring-offset-background transition-[color,background-color,border-color,transform] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 select-none [&_svg]:shrink-0 enabled:active:scale-[0.97]",
  {
    variants: {
      variant: {
        default: primaryLook,
        outline: secondaryLook,
        ghost: tertiaryLook,
        /** @deprecated use `default` */
        destructive: primaryLook,
        /** @deprecated use `outline` */
        secondary: secondaryLook,
        /** @deprecated use `ghost` */
        link: "text-foreground underline underline-offset-4 hover:text-primary",
      },
      size: {
        default: "h-9 px-4",
        sm: "h-8 px-3 text-xs",
        xs: "h-8 rounded-lg px-3 text-xs",
        lg: "h-11 px-6 text-base",
        touch: "h-11 px-5 text-base",
        display: "h-14 px-7 text-lg font-bold",
        icon: "size-9 p-0",
        "icon-sm": "size-8 p-0",
        "icon-touch": "size-11 p-0",
        "icon-display": "size-14 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  static?: boolean
  celebrate?: boolean
  celebrateOnClick?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      static: isStatic = false,
      celebrate = false,
      celebrateOnClick = false,
      children,
      onClick,
      ...props
    },
    ref
  ) => {
    const [isBursting, setIsBursting] = React.useState(false)
    const burstTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)

    React.useEffect(() => {
      return () => {
        if (burstTimeoutRef.current) clearTimeout(burstTimeoutRef.current)
      }
    }, [])

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      if (celebrateOnClick && !props.disabled) {
        if (typeof navigator !== "undefined" && "vibrate" in navigator) {
          try {
            navigator.vibrate([10, 20])
          } catch {
            // Ignore if blocked by browser policy
          }
        }
        setIsBursting(true)
        if (burstTimeoutRef.current) clearTimeout(burstTimeoutRef.current)
        burstTimeoutRef.current = setTimeout(() => setIsBursting(false), 450)
      }
      onClick?.(e)
    }

    if (asChild) {
      return (
        <Slot
          className={cn(
            buttonVariants({ variant, size }),
            !isStatic && "enabled:active:scale-[0.96]",
            className
          )}
          ref={ref}
          onClick={handleClick}
          {...props}
        >
          {children}
        </Slot>
      )
    }

    const showCelebration = celebrate || isBursting

    return (
      <button
        className={cn(
          buttonVariants({ variant, size }),
          !isStatic && "enabled:active:scale-[0.96]",
          showCelebration && "relative",
          className
        )}
        ref={ref}
        onClick={handleClick}
        {...props}
      >
        {children}
        {showCelebration && <CelebrationBurst active={true} />}
      </button>
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
