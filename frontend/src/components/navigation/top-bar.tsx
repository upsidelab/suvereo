import { Fragment } from "react";
import { Link } from "react-router-dom";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb.tsx";
import { OpenSidebarButton } from "@/components/navigation/open-sidebar-button.tsx";
import { Breadcrumbs, Crumb } from "@/lib/breadcrumbs.ts";
import { useDocumentTitle } from "@/lib/document-title.ts";
import { dataSetHome } from "@/lib/home.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";

export interface TopBarProps {
  breadcrumbs: Breadcrumbs | null;
  /** Set when the page has a header of its own; the browser tab still takes its name from here. */
  isHidden: boolean;
}

export function TopBar({ breadcrumbs, isHidden }: TopBarProps) {
  const { currentDataSet, entityTypes } = useApplicationContext()!;

  const workspace: Crumb[] = currentDataSet
    ? [{ label: currentDataSet.name, to: dataSetHome(currentDataSet, entityTypes) ?? undefined }]
    : [];
  const scope = breadcrumbs?.scope === "instance" ? [{ label: "Instance" }] : workspace;
  const trail: Crumb[] = breadcrumbs ? [...scope, ...breadcrumbs.crumbs] : [];

  const tabLabels = trail.filter(({ hiddenFromTab }) => !hiddenFromTab).map(({ label }) => label);
  useDocumentTitle(...tabLabels.reverse());

  if (isHidden) return null;

  return (
    <header className="flex h-topbar shrink-0 items-center gap-2 pl-4 pr-3 md:pl-6">
      <OpenSidebarButton />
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
