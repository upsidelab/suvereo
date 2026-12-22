import { EditDataSetForm } from "@/components/data-sets/edit-data-set-form.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
import { PageMain } from "@/components/util/page-main.tsx";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";

export function EditDataSet() {
  useBreadcrumbs("workspace", { label: "Settings" });

  const { hasPermission } = useApplicationContext()!;
  const canChangeDataSets = hasPermission(PERMISSIONS.DATA_SET.CHANGE);

  return (
    <PageMain>
      <PageHeading
        title={canChangeDataSets ? "Edit Data Set" : "Data Set"}
        description={canChangeDataSets
          ? "Update your data set configuration."
          : "Your data set's configuration."}
      />
      <EditDataSetForm />
    </PageMain>
  )
}
