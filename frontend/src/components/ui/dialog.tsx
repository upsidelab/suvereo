"use client"

import * as React from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { dialogMotion, overlayMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { XIcon } from "lucide-react"

const Dialog = DialogPrimitive.Root

const DialogTrigger = DialogPrimitive.Trigger

const DialogPortal = DialogPrimitive.Portal

const DialogClose = DialogPrimitive.Close

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50 bg-surface-overlay",
      overlayMotion,
      className
    )}
    {...props}
  />
))
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName

// A menu item is gone once its menu closes, so its menu's button stands in for it.
const lastingOpener = (element: Element | null) => {
  const menuButtonId = element?.closest('[role="menu"]')?.getAttribute("aria-labelledby")
  return menuButtonId ? document.getElementById(menuButtonId) : element
}

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & { noBackdrop?: boolean; closeDisabled?: boolean }
>(({ className, children, noBackdrop = false, closeDisabled = false, onOpenAutoFocus, onCloseAutoFocus, ...props }, ref) => {
  const openerRef = React.useRef<Element | null>(null)

  const rememberOpener = (event: Event) => {
    openerRef.current = lastingOpener(document.activeElement)
    onOpenAutoFocus?.(event)
  }

  // Radix returns focus only to a DialogTrigger; most dialogs here open from state.
  const returnFocus = (event: Event) => {
    onCloseAutoFocus?.(event)
    const opener = openerRef.current
    if (event.defaultPrevented || !(opener instanceof HTMLElement) || opener === document.body) return
    event.preventDefault()
    if (opener.isConnected) {
      opener.focus()
    } else if (document.activeElement === document.body) {
      // The row that opened the dialog was deleted, or its page was left.
      document.getElementById("content")?.focus({ preventScroll: true })
    }
  }

  return (
    <DialogPortal>
      {!noBackdrop && <DialogOverlay />}
      <DialogPrimitive.Content
        ref={ref}
        onOpenAutoFocus={rememberOpener}
        onCloseAutoFocus={returnFocus}
        className={cn(
          "fixed left-[50%] top-[50%] z-50 grid grid-cols-1 w-[calc(100%-2rem)] max-w-lg translate-x-[-50%] translate-y-[-50%] gap-6 rounded-hero border border-line-hairline bg-surface-raised p-6 shadow-overlay",
          dialogMotion,
          className
        )}
        {...props}
      >
        {children}
        <DialogPrimitive.Close disabled={closeDisabled} className="absolute right-6 top-6 flex size-8 items-center justify-center rounded-nav text-icon transition-colors duration-fast hover:bg-surface-hover hover:text-fg-primary focus-ring disabled:pointer-events-none disabled:opacity-50">
          <XIcon className="size-4" />
          <span className="sr-only">Close</span>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPortal>
  )
})
DialogContent.displayName = DialogPrimitive.Content.displayName

const DialogHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex flex-col gap-1 pr-12",
      className
    )}
    {...props}
  />
)
DialogHeader.displayName = "DialogHeader"

const DialogFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
      className
    )}
    {...props}
  />
)
DialogFooter.displayName = "DialogFooter"

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn(
      "break-words text-title font-semibold text-fg-primary",
      className
    )}
    {...props}
  />
))
DialogTitle.displayName = DialogPrimitive.Title.displayName

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-small text-fg-tertiary", className)}
    {...props}
  />
))
DialogDescription.displayName = DialogPrimitive.Description.displayName

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
}
