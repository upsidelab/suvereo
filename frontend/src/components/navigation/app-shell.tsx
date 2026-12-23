import { useLayoutEffect, useRef, useState } from "react";
import { matchPath, Outlet, useLocation } from "react-router-dom";
import { MainSidebar } from "@/components/navigation/main-sidebar.tsx";
import { TopBar } from "@/components/navigation/top-bar.tsx";
import { Button } from "@/components/ui/button.tsx";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar.tsx";
import { Breadcrumbs, SetBreadcrumbsContext } from "@/lib/breadcrumbs.ts";

function ContentPanel() {
  const { pathname } = useLocation();
  const [breadcrumbs, setBreadcrumbs] = useState<Breadcrumbs | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    scrollRef.current?.scrollTo(0, 0);
  }, [pathname]);

  const workspaceId = matchPath("/data-sets/:id/*", pathname)?.params.id;

  return (
    <SidebarInset>
      <TopBar breadcrumbs={breadcrumbs} />
      <SetBreadcrumbsContext.Provider value={setBreadcrumbs}>
        {/* Positioned, so that what is hidden with `absolute` scrolls with it and not with the window. */}
        <div ref={scrollRef} id="content" tabIndex={-1} className="relative min-h-0 flex-1 overflow-y-auto outline-none">
          <div className="flex min-h-full flex-col">
            <Outlet key={workspaceId} />
          </div>
        </div>
      </SetBreadcrumbsContext.Provider>
    </SidebarInset>
  );
}

export function AppShell() {
  return (
    <SidebarProvider>
      <Button
        variant="outline"
        className="fixed left-3 top-3 z-50 -translate-y-20 focus-visible:translate-y-0"
        onClick={() => document.getElementById("content")?.focus()}
      >
        Skip to content
      </Button>
      <MainSidebar />
      <ContentPanel />
    </SidebarProvider>
  );
}
