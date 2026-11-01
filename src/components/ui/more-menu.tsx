"use client"

import * as React from "react"
import { MoreVertical } from "@/components/icons"
import { IconButton } from "@/components/ui/icon-button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

export interface MoreMenuProps {
  /** Info tip + accessible name of the trigger (e.g. t('moreActions')). */
  label: string
  size?: "default" | "sm"
  align?: "start" | "center" | "end"
  open?: boolean
  onOpenChange?: (open: boolean) => void
  className?: string
  contentClassName?: string
  children: React.ReactNode
}

/**
 * The single "more options" affordance. Always `MoreVertical`, always a tertiary
 * icon button with an info tip, always opens the subtle `DropdownMenuContent`.
 * Populate with `DropdownMenuItem` / `DropdownMenuSeparator` / `DropdownMenuLabel`.
 */
function MoreMenu({
  label,
  size = "default",
  align = "end",
  open,
  onOpenChange,
  className,
  contentClassName,
  children,
}: MoreMenuProps) {
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange} modal={false}>
      <DropdownMenuTrigger asChild>
        <IconButton label={label} size={size} className={className}>
          <MoreVertical />
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className={cn(contentClassName)}>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export { MoreMenu }
