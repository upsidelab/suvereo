import { createContext } from "react";
import { Account, AgentDetails, DataSet, EntityType, ListedAgent } from "@/lib/types.ts";

export interface ApplicationContextValue {
  dataSets: DataSet[];
  /** Null until they load. */
  entityTypes: EntityType[] | null;
  dataSetId: number | null;
  availableAgents: ListedAgent[];
  /** Agents whose stored settings the server no longer accepts. Only admins get to know them. */
  corruptedAgents: ListedAgent[];
  isLoadingAgents: boolean;
  /** Asks for the agents again, unless they are on their way or just came. Brings why they didn't load, or null. */
  refetchAgents: () => Promise<unknown>;
  /** Shows an agent the way it was just saved, and asks for all of them again. */
  putAgent: (agent: AgentDetails) => void;
  /** Takes out an agent that was just deleted, and asks for the others again. */
  removeAgent: (agentId: number) => void;
  account: Account | null;
  setAccount: (account: Account | null) => void;
  supportedFileExtensions: string[];
  isLoadingFileExtensions: boolean;
  fileExtensionsError: string | null;
}

export const ApplicationContext = createContext<ApplicationContextValue | null>(null);
