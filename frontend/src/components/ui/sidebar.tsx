import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { useIsMobile } from "@/hooks/use-mobile"
import { readStored, writeStored } from "@/lib/storage"
import { cn } from "@/lib/utils"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

const SIDEBAR_KEYBOARD_SHORTCUT = "b"

type SidebarState = "expanded" | "collapsed"

type SidebarContext = {
  state: SidebarState
  isMobile: boolean
  openMobile: boolean
  setOpenMobile: (open: boolean) => void
  toggleSidebar: () => void
}

const SidebarContext = React.createContext<SidebarContext | null>(null)

function useSidebar() {
  const context = React.useContext(SidebarContext)
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider.")
  }

  return context
}

const SidebarProvider = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div"> & {
    /** Where the choice is remembered. A part of the app with its own key has its own choice. */
    storageKey: string
    startsAs: SidebarState
  }
>(({ storageKey, startsAs, className, children, ...props }, ref) => {
  const isMobile = useIsMobile()
  const [openMobile, setOpenMobile] = React.useState(false)
  const [chosen, setChosen] = React.useState<Record<string, SidebarState>>({})
  const state = chosen[storageKey] ?? (readStored(storageKey) as SidebarState | null) ?? startsAs

  const toggleSidebar = React.useCallback(() => {
    if (isMobile) {
      setOpenMobile((current) => !current)
      return
    }
    const next = state === "expanded" ? "collapsed" : "expanded"
    setChosen((current) => ({ ...current, [storageKey]: next }))
    writeStored(storageKey, next)
  }, [isMobile, state, storageKey])

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === SIDEBAR_KEYBOARD_SHORTCUT && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        toggleSidebar()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [toggleSidebar])

  const contextValue = React.useMemo<SidebarContext>(
    () => ({ state, isMobile, openMobile, setOpenMobile, toggleSidebar }),
    [state, isMobile, openMobile, toggleSidebar]
  )

  return (
    <SidebarContext.Provider value={contextValue}>
      <TooltipProvider delayDuration={0}>
        <div
          ref={ref}
          className={cn("flex h-svh w-full bg-surface-canvas", className)}
          {...props}
        >
          {children}
        </div>
      </TooltipProvider>
    </SidebarContext.Provider>
  )
})
SidebarProvider.displayName = "SidebarProvider"

const Sidebar = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"nav">
>(({ className, children, ...props }, ref) => {
  const { isMobile, state, openMobile, setOpenMobile } = useSidebar()

  if (isMobile) {
    return (
      <Sheet open={openMobile} onOpenChange={setOpenMobile}>
        <SheetContent
          side="left"
          aria-describedby={undefined}
          className="w-72 bg-surface-canvas p-0 [&>button]:hidden"
        >
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <nav ref={ref} className={cn("flex h-full flex-col px-3 pb-5 pt-4", className)} {...props}>
            {children}
          </nav>
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <nav
      ref={ref}
      data-state={state}
      className={cn(
        "group flex w-sidebar shrink-0 flex-col px-3 pb-5 pt-4 transition-[width,padding] duration-moderate ease-standard data-[state=collapsed]:w-14 data-[state=collapsed]:px-2 data-[state=collapsed]:pt-3 motion-reduce:transition-none",
        className
      )}
      {...props}
    >
      {children}
    </nav>
  )
})
Sidebar.displayName = "Sidebar"

const SidebarInset = React.forwardRef<
  HTMLElement,
  React.ComponentProps<"main">
>(({ className, ...props }, ref) => (
  <main
    ref={ref}
    className={cn(
      "flex min-w-0 flex-1 flex-col overflow-hidden bg-surface-panel md:my-2 md:mr-2 md:rounded-tray md:shadow-panel md:ring-1 md:ring-line-hairline",
      className
    )}
    {...props}
  />
))
SidebarInset.displayName = "SidebarInset"

const SidebarHeader = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div">
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("flex flex-col gap-2 pb-1", className)} {...props} />
))
SidebarHeader.displayName = "SidebarHeader"

const SidebarContent = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div">
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("-mx-1 flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto overflow-x-hidden px-1", className)}
    {...props}
  />
))
SidebarContent.displayName = "SidebarContent"

const SidebarFooter = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div">
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("flex flex-col pt-3", className)} {...props} />
))
SidebarFooter.displayName = "SidebarFooter"

const SidebarGroup = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div">
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("flex w-full min-w-0 flex-col", className)} {...props} />
))
SidebarGroup.displayName = "SidebarGroup"

const SidebarGroupLabel = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div"> & { asChild?: boolean }
>(({ className, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : "div"

  return (
    <Comp
      ref={ref}
      className={cn(
        "flex h-6 w-full shrink-0 items-center justify-between whitespace-nowrap rounded-badge px-2.5 text-caption font-medium text-fg-tertiary outline-none focus-visible:ring-2 focus-visible:ring-ring group-data-[state=collapsed]:hidden [&>svg]:size-3.5 [&>svg]:shrink-0 [&>svg]:text-icon",
        className
      )}
      {...props}
    />
  )
})
SidebarGroupLabel.displayName = "SidebarGroupLabel"

const SidebarMenu = React.forwardRef<
  HTMLUListElement,
  React.ComponentProps<"ul">
>(({ className, ...props }, ref) => (
  <ul ref={ref} className={cn("flex w-full min-w-0 flex-col", className)} {...props} />
))
SidebarMenu.displayName = "SidebarMenu"

const SidebarMenuItem = React.forwardRef<
  HTMLLIElement,
  React.ComponentProps<"li">
>((props, ref) => <li ref={ref} {...props} />)
SidebarMenuItem.displayName = "SidebarMenuItem"

const sidebarMenuButtonVariants = cva(
  "flex w-full items-center gap-3 overflow-hidden whitespace-nowrap text-left text-body text-fg-secondary outline-none transition-[padding,background-color,color] duration-fast focus-visible:ring-2 focus-visible:ring-ring [&>svg]:shrink-0 [&>svg]:text-icon",
  {
    variants: {
      size: {
        default:
          "h-8 rounded-nav px-2.5 group-data-[state=collapsed]:pl-3 group-data-[state=collapsed]:pr-1 [&>svg]:size-4",
        lg: "h-12 rounded-control px-2 group-data-[state=collapsed]:px-1 [&>svg]:size-3.5",
      },
      isActive: {
        true: "bg-surface-selected font-medium text-fg-selected [&>svg]:text-icon-selected",
        false: "hover:bg-surface-hover hover:text-fg-primary data-[state=open]:bg-surface-hover data-[state=open]:text-fg-primary",
      },
    },
    defaultVariants: {
      size: "default",
      isActive: false,
    },
  }
)

const SidebarMenuButton = React.forwardRef<
  HTMLButtonElement,
  React.ComponentProps<"button"> & {
    asChild?: boolean
    tooltip: string
  } & VariantProps<typeof sidebarMenuButtonVariants>
>(({ asChild = false, isActive, size, tooltip, className, ...props }, ref) => {
  const Comp = asChild ? Slot : "button"
  const { isMobile, state } = useSidebar()
  const [isTooltipOpen, setIsTooltipOpen] = React.useState(false)
  const isRail = state === "collapsed" && !isMobile

  React.useEffect(() => {
    if (!isRail) setIsTooltipOpen(false)
  }, [isRail])

  return (
    <Tooltip open={isRail && isTooltipOpen} onOpenChange={(open) => setIsTooltipOpen(isRail && open)}>
      <TooltipTrigger asChild>
        <Comp ref={ref} className={cn(sidebarMenuButtonVariants({ size, isActive }), className)} {...props} />
      </TooltipTrigger>
      <TooltipContent side="right">{tooltip}</TooltipContent>
    </Tooltip>
  )
})
SidebarMenuButton.displayName = "SidebarMenuButton"

export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  useSidebar,
}
