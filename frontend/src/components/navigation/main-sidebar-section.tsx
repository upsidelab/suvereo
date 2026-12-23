import { useState } from "react";
import { ChevronDownIcon, LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar.tsx";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible.tsx";
import { cn } from "@/lib/utils.ts";
import { readStored, writeStored } from "@/lib/storage.ts";

export interface SidebarItem {
  title: string;
  link: string;
  icon: LucideIcon;
  isVisible: boolean;
  isActive: boolean;
}

export interface MainSidebarSectionProps {
  title?: string;
  items: SidebarItem[];
}

function SidebarItems({ items }: { items: SidebarItem[] }) {
  return (
    <SidebarMenu>
      {items.map(({ title, link, icon: Icon, isActive }) => (
        <SidebarMenuItem key={link}>
          <SidebarMenuButton asChild isActive={isActive} tooltip={title}>
            <Link to={link} aria-current={isActive ? "page" : undefined}>
              <Icon />
              <span className="truncate">{title}</span>
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}

export function MainSidebarSection({ title, items }: MainSidebarSectionProps) {
  const visibleItems = items.filter((item) => item.isVisible);
  if (visibleItems.length === 0) {
    return null;
  }

  return (
    <SidebarGroup>
      {title && <SidebarGroupLabel>{title}</SidebarGroupLabel>}
      <SidebarItems items={visibleItems} />
    </SidebarGroup>
  );
}

export interface FoldableSidebarSectionProps extends MainSidebarSectionProps {
  title: string;
  storageKey: string;
}

export function FoldableSidebarSection({ title, items, storageKey }: FoldableSidebarSectionProps) {
  const { state, isMobile } = useSidebar();
  const [isOpen, setIsOpen] = useState(() => readStored(storageKey) !== "folded");
  const isRail = state === "collapsed" && !isMobile;

  const visibleItems = items.filter((item) => item.isVisible);
  if (visibleItems.length === 0) {
    return null;
  }

  const hidesCurrentPage = !isOpen && visibleItems.some((item) => item.isActive);

  const fold = (open: boolean) => {
    setIsOpen(open);
    writeStored(storageKey, open ? null : "folded");
  };

  return (
    <Collapsible asChild open={isOpen || isRail} onOpenChange={fold}>
      <SidebarGroup>
        <SidebarGroupLabel asChild className={cn(hidesCurrentPage && "text-fg-selected")}>
          <CollapsibleTrigger className="transition-colors duration-fast hover:text-fg-primary [&[data-state=closed]>svg]:-rotate-90">
            {title}
            <ChevronDownIcon className="transition-transform duration-fast" />
          </CollapsibleTrigger>
        </SidebarGroupLabel>
        <CollapsibleContent>
          <SidebarItems items={visibleItems} />
        </CollapsibleContent>
      </SidebarGroup>
    </Collapsible>
  );
}
