import { Fragment, useEffect } from "react";
import { Link } from "react-router-dom";
import { PanelLeftOpenIcon } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb.tsx";
import { useSidebar } from "@/components/ui/sidebar.tsx";
import { Breadcrumbs, Crumb } from "@/lib/breadcrumbs.ts";
import { dataSetHome } from "@/lib/home.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";

export interface TopBarProps {
  breadcrumbs: Breadcrumbs | null;
}

export function TopBar({ breadcrumbs }: TopBarProps) {
  const { currentDataSet } = useApplicationContext()!;
  const { isMobile, toggleSidebar } = useSidebar();

  const workspace: Crumb[] = currentDataSet
    ? [{ label: currentDataSet.name, to: dataSetHome(currentDataSet) ?? undefined }]
    : [];
  const scope = breadcrumbs?.scope === "instance" ? [{ label: "Instance" }] : workspace;
  const trail: Crumb[] = breadcrumbs ? [...scope, ...breadcrumbs.crumbs] : [];

  const tabLabels = trail.filter(({ hiddenFromTab }) => !hiddenFromTab).map(({ label }) => label);
  const title = [...tabLabels.reverse(), "Suvereo"].join(" · ");
  useEffect(() => {
    document.title = title;
    return () => {
      document.title = "Suvereo";
    };
  }, [title]);

  return (
    <header className="flex h-topbar shrink-0 items-center gap-2 pl-4 pr-3 md:pl-6">
      {isMobile && (
        <Button variant="ghost" size="icon-sm" onClick={toggleSidebar} aria-label="Open sidebar" className="text-icon">
          <PanelLeftOpenIcon />
        </Button>
      )}
      <Breadcrumb className="min-w-0">
        <BreadcrumbList>
          {trail.map(({ label, to }, index) => (
            <Fragment key={index}>
              {index > 0 && <BreadcrumbSeparator />}
              <BreadcrumbItem>
                {index === trail.length - 1 ? (
                  <BreadcrumbPage>{label}</BreadcrumbPage>
                ) : to ? (
                  <BreadcrumbLink asChild><Link to={to}>{label}</Link></BreadcrumbLink>
                ) : (
                  <span className="truncate">{label}</span>
                )}
              </BreadcrumbItem>
            </Fragment>
          ))}
        </BreadcrumbList>
      </Breadcrumb>
    </header>
  );
}
