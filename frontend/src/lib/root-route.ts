import { DataSet } from "@/lib/types.ts";

export const ROOT_ROUTE_ID = "root";
export const NO_DATA_SETS_PATH = "/no-data-sets";

export interface RootRouteData {
  dataSets: DataSet[];
}
