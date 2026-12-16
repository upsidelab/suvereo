import { useCallback, useState } from "react";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { AssignmentOption, subjectOption } from "@/components/roles/assignment/assignment-option.ts";

const api = new ApiClient(authenticationProviderInstance);

export const OWNER_PICKER_NOTICE =
  "You need the User → View or Service Account → View permission to add owners by name.";

const MISSING_USERS = "You can only add service accounts: adding users needs the User → View permission.";
const MISSING_SERVICE_ACCOUNTS =
  "You can only add users: adding service accounts needs the Service Account → View permission.";

/**
 * Users and service accounts, but no groups: a group cannot own an instance. Each list is optional, so
 * holding only one of the two view permissions still fills the picker with the accounts of that kind.
 */
export function useOwnerCandidates() {
  const [limitation, setLimitation] = useState<string | null>(null);

  const load = useCallback(async (): Promise<AssignmentOption[]> => {
    const [users, serviceAccounts] = await Promise.allSettled([
      api.getAllUsers(),
      api.serviceAccounts().getAllServiceAccounts(),
    ]);

    if (users.status === "rejected" && serviceAccounts.status === "rejected") throw users.reason;

    setLimitation(
      users.status === "rejected" ? MISSING_USERS : serviceAccounts.status === "rejected" ? MISSING_SERVICE_ACCOUNTS : null
    );

    return [
      ...(users.status === "fulfilled"
        ? users.value.map((user) => subjectOption({ ...user, isServiceAccount: false }))
        : []),
      ...(serviceAccounts.status === "fulfilled"
        ? serviceAccounts.value.map((account) => subjectOption({ ...account, isServiceAccount: true }))
        : []),
    ];
  }, []);

  return { load, limitation };
}
