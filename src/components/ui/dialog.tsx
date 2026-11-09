"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Dialog as DialogPrimitive } from "radix-ui"

import { Button } from "@/components/ui/button"
import { IconButton } from "@/components/ui/icon-button"
import { useTranslations } from "next-intl"
import { XIcon } from '@/components/icons'
import { useDismissOnBack } from "@/hooks/useDismissOnBack"

function Dialog({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  onClick,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      onClick={(e) => {
        // Prevent synthetic click bubbling up into parent components (e.g. clickable cards)
        e.stopPropagation();
        onClick?.(e);
      }}
      className={cn(
        "fixed inset-0 isolate z-50 bg-background/60 backdrop-blur-sm transition-opacity duration-150 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 outline-none focus:outline-none focus-visible:outline-none ring-0 focus:ring-0 focus-visible:ring-0",
        className
      )}
      {...props}
    />
  )
}

function DialogBackDismissHandler({ onDismiss }: { onDismiss?: () => void }) {
  const closeTriggerRef = React.useRef<HTMLButtonElement>(null)

  useDismissOnBack({
    isOpen: true,
    onDismiss: () => {
      if (onDismiss) {
        onDismiss()
      } else {
        // Dispatch synthetic Escape keydown on document to trigger Radix DismissableLayer
        document.dispatchEvent(
          new KeyboardEvent('keydown', {
            key: 'Escape',
            code: 'Escape',
            bubbles: true,
            cancelable: true,
          })
        )
        closeTriggerRef.current?.click()
      }
    },
  })

  return (
    <DialogPrimitive.Close
      ref={closeTriggerRef}
      data-slot="dialog-back-dismiss-trigger"
      className="sr-only"
      tabIndex={-1}
      aria-hidden="true"
    />
  )
}

const dialogSizeMap = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
  full: "w-[calc(100vw-1.5rem)] sm:w-[calc(100vw-3rem)] max-w-full h-[calc(100dvh-1.5rem)] sm:h-[calc(100dvh-3rem)] max-h-[96dvh]",
} as const

function DialogContent({
  className,
  overlayClassName,
  children,
  size = "md",
  disableBackDismiss = false,
  onDismiss,
  onClick,
  onOpenAutoFocus,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  size?: keyof typeof dialogSizeMap
  disableBackDismiss?: boolean
  overlayClassName?: string
  onDismiss?: () => void
}) {
  return (
    <DialogPortal>
      <DialogOverlay className={overlayClassName} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto pointer-events-none">
        <DialogPrimitive.Content
          data-slot="dialog-content"
          onClick={(e) => {
            // Prevent synthetic click bubbling up into parent components (e.g. clickable cards)
            e.stopPropagation();
            onClick?.(e);
          }}
          onOpenAutoFocus={(e) => {
            onOpenAutoFocus?.(e);
            if (e.defaultPrevented) return;

            // If explicit autofocus target exists, focus it; otherwise focus dialog content container
            // to prevent automatically focusing the close button and opening its tooltip on dialog launch.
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
            "pointer-events-auto relative flex flex-col w-full h-fit max-h-[90dvh] sm:max-h-[85dvh] rounded-surface border border-border/40 bg-overlay-body p-0 text-foreground shadow-overlay outline-none focus:outline-none focus-visible:outline-none ring-0 focus:ring-0 focus-visible:ring-0 overscroll-contain overflow-x-hidden overflow-y-auto box-border data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:duration-150 data-[state=closed]:duration-100",
            dialogSizeMap[size],
            className
          )}
          {...props}
        >
          {!disableBackDismiss && <DialogBackDismissHandler onDismiss={onDismiss} />}
          {children}
        </DialogPrimitive.Content>
      </div>
    </DialogPortal>
  )
}

/**
 * Overlay header contract: [icon] title (+ optional 1-line description) ........ [close].
 * Pass `icon`/`title`/`description` for the canonical layout. `children` is still
 * accepted for legacy call sites and is rendered in place of title/description.
 */
function DialogHeader({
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
      data-slot="dialog-header"
      className={cn(
        "px-5 py-4 border-b border-border/40 bg-muted/10 flex items-center justify-between shrink-0 gap-3 min-w-0",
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
        {title !== undefined ? <DialogTitle>{title}</DialogTitle> : null}
        {description !== undefined ? (
          <DialogDescription className="truncate">{description}</DialogDescription>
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

/** Scrollable content region. White/lighter surface between grey chrome topbar and footer. */
function DialogBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-body"
      className={cn(
        "flex-1 min-h-0 overflow-y-auto overscroll-contain stylized-scrollbar bg-overlay-body p-5 flex flex-col gap-4 [&>*]:shrink-0",
        className
      )}
      {...props}
    />
  )
}

/**
 * Footer contract: at most TWO actions, right-aligned. Secondary (outline) on the left,
 * primary (filled) on the right. Tertiary actions never live in the footer.
 */
function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  const tCommon = useTranslations("Common")
  if (process.env.NODE_ENV !== "production") {
    const count = React.Children.toArray(children).length + (showCloseButton ? 1 : 0)
    if (count > 2) {
      console.warn(`[DialogFooter] Footers may contain at most 2 buttons (found ${count}).`)
    }
  }
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "px-5 py-3.5 border-t border-border/40 bg-muted/10 flex items-center justify-end gap-2.5 shrink-0",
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

export interface DialogActionsProps {
  cancelLabel?: React.ReactNode
  onCancel?: () => void
  confirmLabel: React.ReactNode
  onConfirm?: () => void
  confirmDisabled?: boolean
  confirmLoading?: boolean
  confirmType?: "button" | "submit"
  confirmVariant?: "default" | "outline"
  celebrateOnConfirm?: boolean
}

/**
 * Standard footer action pair: Cancel on left (secondary), Confirm on right (primary).
 * Enforces the maximum 2 buttons rule in dialog footers.
 */
function DialogActions({
  cancelLabel,
  onCancel,
  confirmLabel,
  onConfirm,
  confirmDisabled = false,
  confirmLoading = false,
  confirmType = "button",
  confirmVariant = "default",
  celebrateOnConfirm = false,
}: DialogActionsProps) {
  const tCommon = useTranslations("Common")
  const cancelText = cancelLabel ?? tCommon("cancel")

  return (
    <>
      {onCancel ? (
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={confirmLoading}
        >
          {cancelText}
        </Button>
      ) : (
        <DialogPrimitive.Close asChild>
          <Button type="button" variant="outline" disabled={confirmLoading}>
            {cancelText}
          </Button>
        </DialogPrimitive.Close>
      )}
      <Button
        type={confirmType}
        variant={confirmVariant}
        onClick={onConfirm}
        disabled={confirmDisabled || confirmLoading}
        celebrateOnClick={celebrateOnConfirm}
      >
        {confirmLoading && (
          <span className="size-3.5 border-2 border-current border-t-transparent rounded-full animate-spin shrink-0" />
        )}
        <span>{confirmLabel}</span>
      </Button>
    </>
  )
}

/**
 * Divider-separated section within a dialog body.
 * Use instead of nesting cards inside cards.
 */
function DialogSection({
  className,
  title,
  description,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  title?: React.ReactNode
  description?: React.ReactNode
}) {
  return (
    <div
      data-slot="dialog-section"
      className={cn(
        "flex flex-col gap-3 pt-4 first:pt-0 border-t border-border/40 first:border-t-0",
        className
      )}
      {...props}
    >
      {(title || description) && (
        <div className="flex flex-col gap-0.5">
          {title && (
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {title}
            </h4>
          )}
          {description && (
            <p className="text-xs text-muted-foreground leading-snug">
              {description}
            </p>
          )}
        </div>
      )}
      {children}
    </div>
  )
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        "font-bold text-base text-foreground tracking-tight truncate",
        className
      )}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        "text-xs leading-snug text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogBody,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
  DialogActions,
  DialogSection,
}
