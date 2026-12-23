import { useLoaderData } from "react-router-dom";
import { NoAccess } from "@/components/data-sets/no-access.tsx";
import { AuthLayout } from "@/components/util/auth-layout.tsx";
import { StartPage } from "@/lib/start-page.ts";

export function NoDataSets() {
  const startPage = useLoaderData() as StartPage;

  return (
    <AuthLayout variant="centered" account={startPage.account}>
      <NoAccess startPage={startPage} />
    </AuthLayout>
  );
}
