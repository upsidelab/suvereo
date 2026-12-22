import { DataSetList } from "@/components/data-sets/data-set-list.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
import { PageMain } from "@/components/util/page-main.tsx";
import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";

export function DataSetsIndex() {
  useBreadcrumbs("instance", { label: "Workspaces" });

  return (
    <PageMain>
      <PageHeading title="Manage Data Sets" description="Organize your content with data sets." />
      <DataSetList />
    </PageMain>
  )
}
