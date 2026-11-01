"use client"

import * as React from "react"
import { Button, type ButtonProps } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export interface IconButtonProps
  extends Omit<ButtonProps, "children" | "size" | "aria-label"> {
  /** Required. Shown as the info tip and used as the accessible name. */
  label: string
  /** 36px (default), 32px (sm inside rows/filters), or 44px (lg/touch for distance profile/scorer). */
  size?: "default" | "sm" | "lg" | "touch"
  tooltipSide?: "top" | "right" | "bottom" | "left"
  children: React.ReactNode
}

/**
 * The only way to render an icon-only button. Always tertiary by default,
 * always shows an info tip, always matches the standardized control heights.
 * The icon is rendered bare (never boxed).
 */
const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ label, size = "default", tooltipSide = "top", variant = "ghost", className, children, type, ...props }, ref) => {
    const iconSize =
      size === "sm"
        ? "icon-sm"
        : size === "lg" || size === "touch"
        ? "icon-touch"
        : "icon"

    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            ref={ref}
            type={props.asChild ? undefined : (type ?? "button")}
            variant={variant}
            size={iconSize}
            aria-label={label}
            className={cn("shrink-0 [&_svg]:size-4", (size === "lg" || size === "touch") && "[&_svg]:size-5", className)}
            {...props}
          >
            {children}
          </Button>
        </TooltipTrigger>
        <TooltipContent side={tooltipSide}>{label}</TooltipContent>
      </Tooltip>
    )
  }
)
IconButton.displayName = "IconButton"

export { IconButton }
