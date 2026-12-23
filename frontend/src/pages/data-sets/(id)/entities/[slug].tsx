import { useParams } from "react-router-dom";
import { PageHeading } from "@/components/util/page-heading.tsx";
import { PageMain } from "@/components/util/page-main.tsx";
import { EntityTable } from "@/components/entities/entity-table.tsx";
import { NotFound } from "@/pages/not-found.tsx";
import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";

export function EntityRecordsPage() {
  const { id, slug } = useParams<{ id: string; slug: string }>();
  const dataSetId = Number(id);
  const { entityTypes } = useApplicationContext()!;
  const entityType = entityTypes?.find((type) => type.slug === slug);
  useBreadcrumbs("workspace", ...(entityType ? [{ label: entityType.label }] : []));

  if (!entityTypes) {
    return null;
  }

  if (!entityType) {
    return <NotFound />;
  }

  return (
    <PageMain>
      <PageHeading title={entityType.label} description={`Browse ${entityType.label.toLowerCase()} in this data set.`} />
      <EntityTable dataSetId={dataSetId} entityType={entityType} />
    </PageMain>
  );
}
