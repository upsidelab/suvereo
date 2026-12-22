import { useLoaderData } from "react-router-dom";
import { FirstRun } from "@/components/data-sets/first-run.tsx";
import { AuthLayout } from "@/components/util/auth-layout.tsx";
import { Account } from "@/lib/types.ts";

export function OnboardingIndex() {
  const account = useLoaderData() as Account;

  return (
    <AuthLayout variant="centered" account={account}>
      <FirstRun />
    </AuthLayout>
  );
}
