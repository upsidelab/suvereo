import { PageHeading } from "@/components/util/page-heading.tsx";
import { PageMain } from "@/components/util/page-main.tsx";
import { UsersList } from "@/components/users/users-list.tsx";
import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";

export function UsersIndex() {
  useBreadcrumbs("instance", { label: "People" });

  return (
    <PageMain>
      <PageHeading title="Manage Users" description="Create user accounts to control access to data sets." />
      <UsersList />
    </PageMain>
  )
}
