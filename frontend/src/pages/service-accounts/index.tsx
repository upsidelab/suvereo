import { ServiceAccountsList } from "@/components/service-accounts/service-accounts-list.tsx";
import { PageMain } from "@/components/util/page-main.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";

export function ApiConnectionIndex() {
  useBreadcrumbs("instance", { label: "Service accounts" });

  return (
    <PageMain>
      <PageHeading title="Manage Service Accounts" description="Create service accounts to control programatic access to data sets" />
      <ServiceAccountsList />
    </PageMain>
  );
}
