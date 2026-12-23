import { Account, DataSet, EntityType } from "@/lib/types.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { DATA_SET_PAGES, firstPageOpenTo, INSTANCE_PAGES } from "@/lib/permissions/pages.ts";
import { NO_DATA_SETS_PATH } from "@/lib/root-route.ts";
import { readStored, writeStored } from "@/lib/storage.ts";

const LAST_DATA_SET_KEY = "suvereo.last-data-set";

export function lastUsedDataSet(dataSets: DataSet[], entityTypes: EntityType[] | null): DataSet | undefined {
  const lastId = readStored(LAST_DATA_SET_KEY);
  const openable = entityTypes ? dataSets.filter((dataSet) => dataSetHome(dataSet, entityTypes) !== null) : dataSets;
  return openable.find((dataSet) => String(dataSet.id) === lastId) ?? openable[0]
    ?? dataSets.find((dataSet) => String(dataSet.id) === lastId) ?? dataSets[0];
}

export function rememberDataSet(id: number): void {
  writeStored(LAST_DATA_SET_KEY, String(id));
}

export function dataSetHome({ id, permissions }: DataSet, entityTypes: EntityType[] | null): string | null {
  const onlyTalksToAgents = permissions.includes(PERMISSIONS.CONVERSATION.CONVERSE)
    && !permissions.includes(PERMISSIONS.AGENT.CHANGE);
  const page = onlyTalksToAgents ? "chat" : firstPageOpenTo(DATA_SET_PAGES, permissions);
  if (page) {
    return `/data-sets/${id}/${page === "chat" ? "chat/new" : page}`;
  }
  // Every member of the workspace can read its data.
  return entityTypes?.length ? `/data-sets/${id}/entities/${entityTypes[0].slug}` : null;
}

export function dataSetSettings(dataSetId: number, hasPermission: (code: string) => boolean): string | null {
  if (hasPermission(PERMISSIONS.DATA_SET.CHANGE)) {
    return `/data-sets/${dataSetId}/edit`;
  }
  return hasPermission(PERMISSIONS.DATA_SET_ROLE.ASSIGN) ? `/data-sets/${dataSetId}/users` : null;
}

export function homePath(dataSets: DataSet[], entityTypes: EntityType[], account: Account): string {
  const dataSet = lastUsedDataSet(dataSets, entityTypes);
  if (!dataSet && account.permissions.includes(PERMISSIONS.DATA_SET.ADD)) {
    return "/onboarding";
  }

  const home = dataSet && dataSetHome(dataSet, entityTypes);
  if (home) {
    return home;
  }

  const instancePage = firstPageOpenTo(INSTANCE_PAGES, account.permissions);
  return instancePage ? `/${instancePage}` : NO_DATA_SETS_PATH;
}
