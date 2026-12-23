import { createContext } from "react";
import { Account, Agent, DataSet, EntityType } from "@/lib/types.ts";

export interface ApplicationContextValue {
  dataSets: DataSet[];
  /** Null until they load. */
  entityTypes: EntityType[] | null;
  dataSetId: number | null;
  setDataSetId: (id: number | null) => void;
  availableAgents: Agent[];
  isLoadingAgents: boolean;
  refetchAgents: () => Promise<void>;
  account: Account | null;
  setAccount: (account: Account | null) => void;
  supportedFileExtensions: string[];
  isLoadingFileExtensions: boolean;
  fileExtensionsError: string | null;
}

export const ApplicationContext = createContext<ApplicationContextValue | null>(null);
