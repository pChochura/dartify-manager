"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Dialog as DialogPrimitive } from "radix-ui"

import { Button } from "@/components/ui/button"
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
        "fixed inset-0 isolate z-50 bg-background/60 backdrop-blur-sm transition-opacity duration-150 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 outline-none focus:outline-none",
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

function DialogContent({
  className,
  overlayClassName,
  children,
  showCloseButton = false,
  disableBackDismiss = false,
  onDismiss,
  onClick,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean
  disableBackDismiss?: boolean
  overlayClassName?: string
  onDismiss?: () => void
}) {
  return (
    <DialogPortal>
      <DialogOverlay className={overlayClassName} />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        onClick={(e) => {
          // Prevent synthetic click bubbling up into parent components (e.g. clickable cards)
          e.stopPropagation();
          onClick?.(e);
        }}
        className={cn(
          "fixed top-1/2 left-1/2 z-50 flex flex-col w-full max-w-[calc(100vw-2rem)] sm:max-w-lg max-h-[88dvh] sm:max-h-[85dvh] -translate-x-1/2 -translate-y-1/2 rounded-2xl sm:rounded-3xl border border-border/50 bg-card p-0 text-card-foreground shadow-2xl transition-none outline-none focus:outline-none focus-visible:outline-none ring-0 focus:ring-0 focus-visible:ring-0 overscroll-contain data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:duration-200 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=closed]:duration-150 overflow-x-hidden overflow-y-auto box-border",
          className
        )}
        {...props}
      >
        {!disableBackDismiss && <DialogBackDismissHandler onDismiss={onDismiss} />}
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close data-slot="dialog-close" asChild>
            <Button
              variant="ghost"
              className="absolute top-3.5 right-3.5 size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors z-50 border-0 shadow-none"
              size="icon"
              aria-label="Close"
            >
              <XIcon className="size-4" />
              <span className="sr-only">Close</span>
            </Button>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  )
}

function DialogHeader({
  className,
  children,
  showCloseButton = true,
  onClose,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
  onClose?: () => void
}) {
  return (
    <div
      data-slot="dialog-header"
      className={cn(
        "px-5 py-4 border-b border-border/40 bg-muted/10 flex items-center justify-between shrink-0 gap-3 min-w-0",
        className
      )}
      {...props}
    >
      <div className="flex flex-col gap-1 min-w-0 flex-1">
        {children}
      </div>
      {showCloseButton && (
        onClose ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors shrink-0 flex items-center justify-center cursor-pointer border-0 shadow-none"
            aria-label="Close"
          >
            <XIcon className="size-4" />
            <span className="sr-only">Close</span>
          </Button>
        ) : (
          <DialogPrimitive.Close asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors shrink-0 flex items-center justify-center cursor-pointer border-0 shadow-none"
              aria-label="Close"
            >
              <XIcon className="size-4" />
              <span className="sr-only">Close</span>
            </Button>
          </DialogPrimitive.Close>
        )
      )}
    </div>
  )
}

function DialogBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-body"
      className={cn(
        "flex-1 min-h-0 overflow-y-auto overscroll-contain stylized-scrollbar p-5 flex flex-col gap-4 [&>*]:shrink-0",
        className
      )}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "px-5 py-3.5 border-t border-border/40 bg-muted/10 flex items-center justify-end gap-2.5 shrink-0",
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close asChild>
          <Button variant="outline" className="rounded-xl h-9 text-xs">Close</Button>
        </DialogPrimitive.Close>
      )}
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
        "font-extrabold text-base sm:text-lg text-foreground tracking-tight truncate",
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
        "text-xs leading-relaxed text-muted-foreground",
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
}
