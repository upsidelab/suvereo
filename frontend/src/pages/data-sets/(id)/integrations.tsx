import { useParams } from "react-router-dom";
import { IntegrationManager } from "@/components/integrations/integration-manager.tsx";
import { PageMain } from "@/components/util/page-main.tsx";
import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";

export function IndexDataSetIntegrations() {
  const dataSetId = Number(useParams().id);
  useBreadcrumbs("workspace", { label: "Integrations" });

  return (
    <PageMain>
      <IntegrationManager key={dataSetId} dataSetId={dataSetId} />
    </PageMain>
  );
}
