import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { loadEntityTypes } from "@/lib/entity-types.ts";
import { dataSetHome, homePath } from "@/lib/home.ts";
import { NO_DATA_SETS_PATH } from "@/lib/root-route.ts";
import { Account } from "@/lib/types.ts";

const api = new ApiClient(authenticationProviderInstance);

export interface StartPage {
  account: Account;
  home: string;
  isMember: boolean;
}

export async function loadStartPage(): Promise<StartPage> {
  const [dataSets, account] = await Promise.all([api.dataSets().getDataSets(), api.getAccount()]);
  const isMember = dataSets.length > 0;
  const needsEntityTypes = dataSets.some((dataSet) => dataSetHome(dataSet, null) === null);
  let home: string;
  try {
    home = homePath(dataSets, needsEntityTypes ? await loadEntityTypes() : [], account);
  } catch (error) {
    home = homePath(dataSets, [], account);
    // Without the lists it is unknown whether a workspace has a page to open.
    if (home === NO_DATA_SETS_PATH) {
      throw error;
    }
  }
  return { account, home, isMember };
}

/** Where to go after creating a workspace: its first page, or the list for a person who can't open it. */
export async function loadHomeOf(dataSetId: number): Promise<string> {
  try {
    const dataSet = (await api.dataSets().getDataSets()).find(({ id }) => id === dataSetId);
    const home = dataSet && (dataSetHome(dataSet, null) ?? dataSetHome(dataSet, await loadEntityTypes()));
    return home ?? "/data-sets";
  } catch (error) {
    console.error("Failed to find the first page of the new workspace:", error);
    return "/data-sets";
  }
}
