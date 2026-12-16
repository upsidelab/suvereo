import { useCallback } from "react";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { AssignmentOption, subjectOption } from "@/components/roles/assignment/assignment-option.ts";

const api = new ApiClient(authenticationProviderInstance);

export const OWNER_PICKER_NOTICE =
  "You need the User → View and Service Account → View permissions to add owners by name.";

/** Users and service accounts, but no groups: a group cannot own an instance. */
export function useOwnerCandidates() {
  return useCallback(async (): Promise<AssignmentOption[]> => {
    const [users, serviceAccounts] = await Promise.all([
      api.getAllUsers(),
      api.serviceAccounts().getAllServiceAccounts(),
    ]);

    return [
      ...users.map((user) => subjectOption({ ...user, isServiceAccount: false })),
      ...serviceAccounts.map((account) => subjectOption({ ...account, isServiceAccount: true })),
    ];
  }, []);
}
