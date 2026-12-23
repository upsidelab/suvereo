import { Account, DataSet } from "@/lib/types.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { DATA_SET_PAGES, firstPageOpenTo, INSTANCE_PAGES } from "@/lib/permissions/pages.ts";
import { NO_DATA_SETS_PATH } from "@/lib/root-route.ts";
import { readStored, writeStored } from "@/lib/storage.ts";

const LAST_DATA_SET_KEY = "suvereo.last-data-set";

export function lastUsedDataSet(dataSets: DataSet[]): DataSet | undefined {
  const lastId = readStored(LAST_DATA_SET_KEY);
  const openable = dataSets.filter((dataSet) => dataSetHome(dataSet) !== null);
  return openable.find((dataSet) => String(dataSet.id) === lastId) ?? openable[0]
    ?? dataSets.find((dataSet) => String(dataSet.id) === lastId) ?? dataSets[0];
}

export function rememberDataSet(id: number): void {
  writeStored(LAST_DATA_SET_KEY, String(id));
}

export function dataSetHome(dataSet: DataSet): string | null {
  const { permissions } = dataSet;
  const onlyTalksToAgents = permissions.includes(PERMISSIONS.CONVERSATION.CONVERSE)
    && !permissions.includes(PERMISSIONS.AGENT.CHANGE);
  const page = onlyTalksToAgents ? "chat" : firstPageOpenTo(DATA_SET_PAGES, permissions);
  if (!page) {
    return null;
  }
  return `/data-sets/${dataSet.id}/${page === "chat" ? "chat/new" : page}`;
}

export function dataSetSettings(dataSetId: number, hasPermission: (code: string) => boolean): string | null {
  if (hasPermission(PERMISSIONS.DATA_SET.CHANGE)) {
    return `/data-sets/${dataSetId}/edit`;
  }
  return hasPermission(PERMISSIONS.DATA_SET_ROLE.ASSIGN) ? `/data-sets/${dataSetId}/users` : null;
}

export function homePath(dataSets: DataSet[], account: Account): string {
  const dataSet = lastUsedDataSet(dataSets);
  if (!dataSet && account.permissions.includes(PERMISSIONS.DATA_SET.ADD)) {
    return "/onboarding";
  }

  const home = dataSet && dataSetHome(dataSet);
  if (home) {
    return home;
  }

  const instancePage = firstPageOpenTo(INSTANCE_PAGES, account.permissions);
  return instancePage ? `/${instancePage}` : NO_DATA_SETS_PATH;
}
