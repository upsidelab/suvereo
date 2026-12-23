import { Link, useLocation } from "react-router-dom";
import { tabsListVariants, tabsTriggerVariants } from "@/components/ui/tabs.tsx";
import { cn } from "@/lib/utils.ts";

export interface LinkTabsProps {
  /** What the tabs belong to, for screen readers. */
  label: string;
  tabs: { label: string; to: string }[];
  className?: string;
}

/** Tabs that are pages of their own. */
export function LinkTabs({ label, tabs, className }: LinkTabsProps) {
  const { pathname } = useLocation();

  return (
    <nav aria-label={label} className={cn(tabsListVariants({ variant: "line" }), className)}>
      {tabs.map((tab) => {
        const isOpen = tab.to === pathname;
        return (
          <Link
            key={tab.to}
            to={tab.to}
            aria-current={isOpen ? "page" : undefined}
            data-state={isOpen ? "active" : undefined}
            className={tabsTriggerVariants({ variant: "line" })}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
