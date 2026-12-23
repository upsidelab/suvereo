import { useLayoutEffect, useRef, useState } from "react";
import { matchPath, Outlet, useLocation, useMatch } from "react-router-dom";
import { MainSidebar } from "@/components/navigation/main-sidebar.tsx";
import { TopBar } from "@/components/navigation/top-bar.tsx";
import { Button } from "@/components/ui/button.tsx";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar.tsx";
import { Breadcrumbs, SetBreadcrumbsContext, SetOwnHeaderContext } from "@/lib/breadcrumbs.ts";

const SIDEBAR = { storageKey: "suvereo.sidebar", startsAs: "expanded" } as const;
// In Chat the list of recent chats stands beside it, so it starts as a rail and has a choice of its own.
const CHAT_SIDEBAR = { storageKey: "suvereo.sidebar-in-chat", startsAs: "collapsed" } as const;

interface ContentPanelProps {
  breadcrumbs: Breadcrumbs | null;
  setBreadcrumbs: (breadcrumbs: Breadcrumbs | null) => void;
}

function ContentPanel({ breadcrumbs, setBreadcrumbs }: ContentPanelProps) {
  const { pathname } = useLocation();
  const [hasOwnHeader, setHasOwnHeader] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    scrollRef.current?.scrollTo(0, 0);
  }, [pathname]);

  const workspaceId = matchPath("/data-sets/:id/*", pathname)?.params.id;

  return (
    <SidebarInset>
      <TopBar breadcrumbs={breadcrumbs} isHidden={hasOwnHeader} />
      <SetBreadcrumbsContext.Provider value={setBreadcrumbs}>
        <SetOwnHeaderContext.Provider value={setHasOwnHeader}>
          {/* Positioned, so that what is hidden with `absolute` scrolls with it and not with the window. */}
          <div
            ref={scrollRef}
            id="content"
            tabIndex={-1}
            className="relative min-h-0 flex-1 overflow-y-auto outline-none has-[[data-save-bar]]:scroll-pb-36"
          >
            <div className="flex min-h-full flex-col">
              <Outlet key={workspaceId} />
            </div>
          </div>
        </SetOwnHeaderContext.Provider>
      </SetBreadcrumbsContext.Provider>
    </SidebarInset>
  );
}

export function AppShell() {
  const [breadcrumbs, setBreadcrumbs] = useState<Breadcrumbs | null>(null);
  const isChat = useMatch("/data-sets/:id/chat/*") !== null;

  return (
    <SidebarProvider {...(isChat ? CHAT_SIDEBAR : SIDEBAR)}>
      <Button
        variant="outline"
        className="fixed left-3 top-3 z-50 -translate-y-20 focus-visible:translate-y-0"
        onClick={() => document.getElementById("content")?.focus()}
      >
        Skip to content
      </Button>
      <MainSidebar section={breadcrumbs?.crumbs[0]?.to} />
      <ContentPanel breadcrumbs={breadcrumbs} setBreadcrumbs={setBreadcrumbs} />
    </SidebarProvider>
  );
}
