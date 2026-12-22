import { ReactNode, useCallback, useState, useEffect, useRef } from "react";
import { ApplicationContext, ApplicationContextValue } from "@/lib/application-context.ts";
import { Account, Agent, EntityType } from "@/lib/types.ts";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { useLocation, useRouteLoaderData } from "react-router-dom";
import { ROOT_ROUTE_ID, RootRouteData } from "@/lib/root-route.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { loadEntityTypes } from "@/lib/entity-types.ts";
import { lastUsedDataSet, rememberDataSet } from "@/lib/home.ts";

const api = new ApiClient(authenticationProviderInstance);
const NO_AGENTS: Agent[] = [];
const NO_ROOT_DATA: RootRouteData = { dataSets: [] };

export interface ApplicationContextProviderProps {
  children: ReactNode;
}

function extractDataSetIdFromPath(path: string): number | null {
  const match = path.match(/\/data-sets\/(\d+)/);
  return match ? parseInt(match[1]) : null;
}

export function ApplicationContextProvider({ children }: ApplicationContextProviderProps) {
  // Onboarding mounts this provider outside the root route, where there is no loader data - and no
  // data sets either, since that is the only way onboarding is reached.
  const { dataSets } = (useRouteLoaderData(ROOT_ROUTE_ID) as RootRouteData | undefined) ?? NO_ROOT_DATA;
  const [entityTypes, setEntityTypes] = useState<EntityType[] | null>(null);
  const [selectedDataSetId, setDataSetId] = useState<number | null>(null);
  const [agentsByDataSet, setAgentsByDataSet] = useState<Record<number, Agent[]>>({});
  const [account, setAccount] = useState<Account | null>(null);
  const [accountError, setAccountError] = useState<Error | null>(null);
  const [supportedFileExtensions, setSupportedFileExtensions] = useState<string[]>([]);
  const [isLoadingFileExtensions, setIsLoadingFileExtensions] = useState(true);
  const [fileExtensionsError, setFileExtensionsError] = useState<string | null>(null);
  const hasFetchedFileExtensions = useRef(false);
  const { pathname } = useLocation();

  const dataSetInPath = dataSets.find(({ id }) => id === extractDataSetIdFromPath(pathname));
  const dataSet = dataSetInPath
    ?? dataSets.find(({ id }) => id === selectedDataSetId)
    ?? lastUsedDataSet(dataSets, entityTypes);
  const dataSetId = dataSet?.id ?? null;
  const canViewAgents = !!dataSet?.permissions.includes(PERMISSIONS.AGENT.VIEW);
  const loadedAgents = dataSetId !== null && canViewAgents ? agentsByDataSet[dataSetId] : NO_AGENTS;

  // Until the entity types load, a workspace that the path doesn't name is a guess.
  const isDataSetKnown = !!dataSetInPath || entityTypes !== null;

  useEffect(() => {
    if (dataSetId !== null && isDataSetKnown) {
      setDataSetId(dataSetId);
      rememberDataSet(dataSetId);
    }
  }, [dataSetId, isDataSetKnown]);

  const hasDataSets = dataSets.length > 0;
  useEffect(() => {
    // The server refuses the entity types to people without a workspace.
    if (hasDataSets) {
      loadEntityTypes().then(setEntityTypes).catch((error) => {
        console.error("Failed to load the entity types:", error);
        setEntityTypes([]);
      });
    }
  }, [hasDataSets]);

  useEffect(() => {
    if (!account) {
      api.getAccount().then(setAccount).catch(setAccountError);
    }
  }, [account]);

  const refetchAgents = useCallback(async () => {
    if (dataSetId === null || !canViewAgents) {
      return;
    }

    let agents = NO_AGENTS;
    try {
      agents = await api.agents().getDatasetAvailableAgents(dataSetId);
    } catch (error) {
      console.error("Failed to load agents:", error);
    }
    setAgentsByDataSet((previous) => ({ ...previous, [dataSetId]: agents.filter(({ corrupted }) => !corrupted) }));
  }, [dataSetId, canViewAgents]);

  useEffect(() => {
    refetchAgents();
  }, [refetchAgents]);

  useEffect(() => {
    const fetchSupportedFileExtensions = async () => {
      if (hasFetchedFileExtensions.current) return;
      hasFetchedFileExtensions.current = true;

      try {
        const supportedTypes = await api.conversations().getSupportedFileTypes();
        setSupportedFileExtensions(supportedTypes.supported_extensions);
        setFileExtensionsError(null);
      } catch (error) {
        console.error('Failed to fetch supported file types:', error);
        setSupportedFileExtensions([]);
        setFileExtensionsError('Failed to load supported file types');
      } finally {
        setIsLoadingFileExtensions(false);
      }
    };

    fetchSupportedFileExtensions();
  }, []);

  if (accountError) {
    throw accountError;
  }

  const value: ApplicationContextValue = {
    dataSets,
    entityTypes,
    dataSetId,
    setDataSetId,
    availableAgents: loadedAgents ?? NO_AGENTS,
    isLoadingAgents: !loadedAgents,
    refetchAgents,
    account,
    setAccount,
    supportedFileExtensions,
    isLoadingFileExtensions,
    fileExtensionsError
  };

  return (
    <ApplicationContext.Provider value={value}>
      {children}
    </ApplicationContext.Provider>
  );
}
