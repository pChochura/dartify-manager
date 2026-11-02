"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { IconButton } from "@/components/ui/icon-button"
import { XIcon } from "@/components/icons"
import { useTranslations } from "next-intl"
import { useDismissOnBack } from "@/hooks/useDismissOnBack"

const Sheet = DialogPrimitive.Root
const SheetTrigger = DialogPrimitive.Trigger
const SheetClose = DialogPrimitive.Close
const SheetPortal = DialogPrimitive.Portal

function SheetOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="sheet-overlay"
      className={cn(
        "fixed inset-0 isolate z-50 bg-background/60 backdrop-blur-sm transition-opacity duration-150 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 outline-none focus:outline-none",
        className
      )}
      {...props}
    />
  )
}

function SheetContent({
  className,
  children,
  side = "right",
  onDismiss,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  side?: "right" | "bottom"
  onDismiss?: () => void
}) {
  const closeTriggerRef = React.useRef<HTMLButtonElement>(null)

  useDismissOnBack({
    isOpen: true,
    onDismiss: () => {
      if (onDismiss) {
        onDismiss()
      } else {
        document.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Escape",
            code: "Escape",
            bubbles: true,
            cancelable: true,
          })
        )
        closeTriggerRef.current?.click()
      }
    },
  })

  return (
    <SheetPortal>
      <SheetOverlay />
      <DialogPrimitive.Content
        data-slot="sheet-content"
        onOpenAutoFocus={(e) => {
          props.onOpenAutoFocus?.(e);
          if (e.defaultPrevented) return;

          const target = (e.currentTarget as HTMLElement)?.querySelector<HTMLElement>(
            "[data-autofocus], [autofocus]"
          );
          if (target) {
            e.preventDefault();
            target.focus();
          } else {
            e.preventDefault();
            (e.currentTarget as HTMLElement)?.focus();
          }
        }}
        tabIndex={-1}
        className={cn(
          "fixed z-50 flex flex-col bg-overlay-body border-border/40 text-foreground shadow-overlay transition-transform duration-200 outline-none overscroll-contain overflow-hidden",
          side === "right" &&
            "inset-y-0 right-0 h-full w-full sm:max-w-md border-l data-[state=open]:animate-in data-[state=open]:slide-in-from-right data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right",
          side === "bottom" &&
            "inset-x-0 bottom-0 max-h-[85dvh] rounded-t-surface border-t data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom",
          className
        )}
        {...props}
      >
        <DialogPrimitive.Close
          ref={closeTriggerRef}
          data-slot="sheet-back-dismiss-trigger"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
        />
        {children}
      </DialogPrimitive.Content>
    </SheetPortal>
  )
}

function SheetHeader({
  className,
  children,
  icon,
  title,
  description,
  showCloseButton = true,
  onClose,
  ...props
}: Omit<React.ComponentProps<"div">, "title"> & {
  icon?: React.ReactNode
  title?: React.ReactNode
  description?: React.ReactNode
  showCloseButton?: boolean
  onClose?: () => void
}) {
  const tCommon = useTranslations("Common")
  return (
    <div
      data-slot="sheet-header"
      className={cn(
        "px-5 py-4 border-b border-border/40 bg-overlay-chrome flex items-center justify-between shrink-0 gap-3 min-w-0",
        className
      )}
      {...props}
    >
      {icon ? (
        <span aria-hidden="true" className="shrink-0 text-muted-foreground [&_svg]:size-5">
          {icon}
        </span>
      ) : null}
      <div className="flex flex-col gap-0.5 min-w-0 flex-1">
        {title !== undefined ? (
          <DialogPrimitive.Title className="font-bold text-base text-foreground tracking-tight truncate">
            {title}
          </DialogPrimitive.Title>
        ) : null}
        {description !== undefined ? (
          <DialogPrimitive.Description className="text-xs leading-snug text-muted-foreground truncate">
            {description}
          </DialogPrimitive.Description>
        ) : null}
        {children}
      </div>
      {showCloseButton &&
        (onClose ? (
          <IconButton label={tCommon("close")} onClick={onClose}>
            <XIcon />
          </IconButton>
        ) : (
          <DialogPrimitive.Close asChild>
            <IconButton label={tCommon("close")}>
              <XIcon />
            </IconButton>
          </DialogPrimitive.Close>
        ))}
    </div>
  )
}

function SheetBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-body"
      className={cn(
        "flex-1 min-h-0 overflow-y-auto overscroll-contain stylized-scrollbar bg-overlay-body p-5 flex flex-col gap-4 [&>*]:shrink-0",
        className
      )}
      {...props}
    />
  )
}

function SheetFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  const tCommon = useTranslations("Common")
  return (
    <div
      data-slot="sheet-footer"
      className={cn(
        "px-5 py-3.5 border-t border-border/40 bg-overlay-chrome flex items-center justify-end gap-2.5 shrink-0",
        className
      )}
      {...props}
    >
      {showCloseButton && (
        <DialogPrimitive.Close asChild>
          <Button variant="outline">{tCommon("close")}</Button>
        </DialogPrimitive.Close>
      )}
      {children}
    </div>
  )
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetBody,
  SheetFooter,
}
