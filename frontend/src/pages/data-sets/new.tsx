import { CreateDataSetForm } from "@/components/data-sets/create-data-set-form.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
import { PageMain } from "@/components/util/page-main.tsx";
import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";

export function NewDataSet() {
  useBreadcrumbs("instance", { label: "Workspaces", to: "/data-sets" }, { label: "New workspace" });

  return (
    <PageMain>
      <PageHeading title="New workspace" description="A separate space with its own content, agents and access." />
      <CreateDataSetForm />
    </PageMain>
  )
}
