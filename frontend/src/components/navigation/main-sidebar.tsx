import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  BotIcon,
  DatabaseIcon,
  IdCardIcon,
  KeyRoundIcon,
  LayersIcon,
  MessageCircleIcon,
  MessagesSquareIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  PlugIcon,
  RadioIcon,
  SlidersHorizontalIcon,
  UsersIcon,
  ZapIcon,
} from "lucide-react";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, useSidebar } from "@/components/ui/sidebar.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Logo } from "@/components/util/logo.tsx";
import { DataSetSelector } from "@/components/navigation/data-set-selector.tsx";
import { HelpMenu } from "@/components/navigation/help-menu.tsx";
import {
  FoldableSidebarSection,
  MainSidebarSection,
  SidebarItem,
} from "@/components/navigation/main-sidebar-section.tsx";
import { UserMenu } from "@/components/navigation/user-menu.tsx";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { dataSetSettings } from "@/lib/home.ts";
import { DATA_SET_PAGES, INSTANCE_PAGES } from "@/lib/permissions/pages.ts";
import { EntityType } from "@/lib/types.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";

const api = new ApiClient(authenticationProviderInstance);

function SidebarToggle() {
  const { state, isMobile, toggleSidebar } = useSidebar();
  const isExpanded = state === "expanded" || isMobile;

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={toggleSidebar}
      aria-label={isExpanded ? "Collapse sidebar" : "Expand sidebar"}
      className="shrink-0 text-icon"
    >
      {isExpanded ? <PanelLeftCloseIcon /> : <PanelLeftOpenIcon />}
    </Button>
  );
}

export function MainSidebar() {
  const { dataSetId, dataSets, hasPermission, hasDataSetPermission } = useApplicationContext()!;
  const { setOpenMobile } = useSidebar();
  const { pathname } = useLocation();
  const [entityTypes, setEntityTypes] = useState<EntityType[]>([]);
  const hasDataSetAccess = dataSets.length > 0;

  useEffect(() => {
    if (!hasDataSetAccess) {
      setEntityTypes([]);
      return;
    }

    api.entities().listTypes().then(setEntityTypes).catch(() => setEntityTypes([]));
  }, [hasDataSetAccess]);

  useEffect(() => {
    setOpenMobile(false);
  }, [pathname, setOpenMobile]);

  const canOpen = (page: keyof typeof DATA_SET_PAGES) =>
    DATA_SET_PAGES[page].some((code) => hasDataSetPermission(code));
  const canOpenInstance = (page: keyof typeof INSTANCE_PAGES) =>
    INSTANCE_PAGES[page].some((code) => hasPermission(code));
  const isUnder = (path: string) => pathname === path || pathname.startsWith(`${path}/`);

  const dataSetPath = `/data-sets/${dataSetId}`;
  const settingsPath = dataSetId === null ? null : dataSetSettings(dataSetId, hasPermission);

  const mainItems: SidebarItem[] = [
    {
      title: "Agents",
      link: `${dataSetPath}/agents`,
      icon: BotIcon,
      isVisible: canOpen("agents"),
      isActive: isUnder(`${dataSetPath}/agents`),
    },
    {
      title: "Chat",
      link: `${dataSetPath}/chat/new`,
      icon: MessageCircleIcon,
      isVisible: canOpen("chat"),
      isActive: isUnder(`${dataSetPath}/chat`),
    },
    {
      title: "Conversations",
      link: `${dataSetPath}/history`,
      icon: MessagesSquareIcon,
      isVisible: canOpen("history"),
      isActive: isUnder(`${dataSetPath}/history`),
    },
    {
      title: "Agentic executions",
      link: `${dataSetPath}/agentic-executions`,
      icon: ZapIcon,
      isVisible: canOpen("agentic-executions"),
      isActive: isUnder(`${dataSetPath}/agentic-executions`),
    },
    {
      title: "Always-on agents",
      link: `${dataSetPath}/always-on-agents`,
      icon: RadioIcon,
      isVisible: canOpen("always-on-agents"),
      isActive: isUnder(`${dataSetPath}/always-on-agents`),
    },
  ];

  const configureItems: SidebarItem[] = [
    {
      title: "Integrations",
      link: `${dataSetPath}/integrations`,
      icon: PlugIcon,
      isVisible: canOpen("integrations"),
      isActive: isUnder(`${dataSetPath}/integrations`),
    },
    {
      title: "Settings",
      link: settingsPath ?? dataSetPath,
      icon: SlidersHorizontalIcon,
      isVisible: settingsPath !== null,
      isActive: isUnder(`${dataSetPath}/edit`) || isUnder(`${dataSetPath}/users`),
    },
  ];

  const dataItems: SidebarItem[] = entityTypes.map(({ label, slug }) => ({
    title: label,
    link: `${dataSetPath}/entities/${slug}`,
    icon: LayersIcon,
    isVisible: true,
    isActive: isUnder(`${dataSetPath}/entities/${slug}`),
  }));

  const instanceItems: SidebarItem[] = [
    {
      title: "Workspaces",
      link: "/data-sets",
      icon: DatabaseIcon,
      isVisible: canOpenInstance("data-sets"),
      isActive: pathname === "/data-sets" || pathname === "/data-sets/new",
    },
    {
      title: "People",
      link: "/users",
      icon: UsersIcon,
      isVisible: canOpenInstance("users"),
      isActive: isUnder("/users"),
    },
    {
      title: "Service accounts",
      link: "/service-accounts",
      icon: KeyRoundIcon,
      isVisible: canOpenInstance("service-accounts"),
      isActive: isUnder("/service-accounts"),
    },
    {
      title: "Roles",
      link: "/roles",
      icon: IdCardIcon,
      isVisible: canOpenInstance("roles"),
      isActive: isUnder("/roles"),
    },
  ];

  return (
    <Sidebar aria-label="Main">
      <SidebarHeader>
        <div className="flex h-10 items-center justify-between pl-2.5 pt-2 group-data-[state=collapsed]:justify-center group-data-[state=collapsed]:pl-0">
          <Logo className="group-data-[state=collapsed]:hidden" />
          <SidebarToggle />
        </div>
        <DataSetSelector />
      </SidebarHeader>
      <SidebarContent>
        {hasDataSetAccess && (
          <>
            <MainSidebarSection items={mainItems} />
            <MainSidebarSection title="Configure" items={configureItems} />
            <MainSidebarSection title="Data" items={dataItems} />
          </>
        )}
        <div className="mt-auto">
          <FoldableSidebarSection title="Instance" items={instanceItems} storageKey="suvereo.sidebar-instance" />
        </div>
      </SidebarContent>
      <SidebarFooter>
        <HelpMenu />
        <UserMenu />
      </SidebarFooter>
    </Sidebar>
  );
}
