import { useState } from "react";
import { TableCell, TableRow } from "@/components/ui/table.tsx";
import { ApiClient } from "@/lib/api.ts";
import { ServiceAccount } from "@/lib/types.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { EditServiceAccountModal } from "./edit-service-account-modal.tsx";
import { PaginatedTable } from "@/components/util/paginated-table.tsx";
import { Check } from "lucide-react";
import { NewServiceAccountModal } from "@/components/service-accounts/new-service-account-modal.tsx";
import { TokenResetModal } from "@/components/service-accounts/token-reset-modal.tsx";
import { ApiError } from "@/lib/api-error.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";

const api = new ApiClient(authenticationProviderInstance);

export function ServiceAccountsList() {
  const { hasPermission } = useApplicationContext()!;
  const canAddServiceAccounts = hasPermission(PERMISSIONS.SERVICE_ACCOUNT.ADD);
  const canChangeServiceAccounts = hasPermission(PERMISSIONS.SERVICE_ACCOUNT.CHANGE);
  const [version, setVersion] = useState(0);
  const [isAccessDenied, setIsAccessDenied] = useState(false);

  const loadServiceAccounts = async (page: number) => {
    try {
      const result = await api.serviceAccounts().getServiceAccounts(page);
      setIsAccessDenied(false);
      return result;
    } catch (loadError) {
      if (loadError instanceof ApiError && loadError.response.status === 403) {
        setIsAccessDenied(true);
        return undefined;
      }
      throw loadError;
    }
  }

  return (
    <>
      {canAddServiceAccounts && (
        <div className="flex flex-col items-end mb-4">
          <NewServiceAccountModal onServiceAccountCreated={() => setVersion(version + 1)} />
        </div>
      )}
      {isAccessDenied ? (
        <div className="text-center py-12">
          <p className="text-lg font-medium text-fg-tertiary">You don't have permission to view service accounts.</p>
        </div>
      ) : (
        <PaginatedTable<ServiceAccount>
          loadItems={loadServiceAccounts}
          itemsReloadDependencies={version}
          noItemsMessage="No service accounts"
          tableHeaders={canChangeServiceAccounts
            ? ["Name", "Date Created", "Active", "Admin", "Actions"]
            : ["Name", "Date Created", "Active", "Admin"]}
          tableRow={(item, index) => {
            return (
              <TableRow key={index}>
                <TableCell width={canChangeServiceAccounts ? "60%" : "80%"}>{item.email}</TableCell>
                <TableCell width="10%">{new Date(item.dateCreated).toLocaleDateString()}</TableCell>
                <TableCell width="5%">{item.isActive && <Check size={16} />}</TableCell>
                <TableCell width="5%">{item.isAdmin && <Check size={16} />}</TableCell>
                {canChangeServiceAccounts && (
                  <TableCell width="20%">
                    <div className="flex gap-4">
                      <EditServiceAccountModal
                        serviceAccount={item}
                        onServiceAccountUpdated={() => setVersion(version + 1)}
                      />
                      <TokenResetModal serviceAccount={item} />
                    </div>
                  </TableCell>
                )}
              </TableRow>
            )
          }}
        />
      )}
    </>
  );
}
