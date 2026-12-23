import { ReactNode, useState, useEffect, useRef } from "react";
import { useDataSetAgents } from "@/hooks/use-data-set-agents.ts";
import { ApplicationContext, ApplicationContextValue } from "@/lib/application-context.ts";
import { Account, EntityType } from "@/lib/types.ts";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { useLocation, useRouteLoaderData } from "react-router-dom";
import { ROOT_ROUTE_ID, RootRouteData } from "@/lib/root-route.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { loadEntityTypes } from "@/lib/entity-types.ts";
import { lastUsedDataSet, rememberDataSet } from "@/lib/home.ts";

const api = new ApiClient(authenticationProviderInstance);

export interface ApplicationContextProviderProps {
  children: ReactNode;
}

function extractDataSetIdFromPath(path: string): number | null {
  const match = path.match(/\/data-sets\/(\d+)/);
  return match ? parseInt(match[1]) : null;
}

export function ApplicationContextProvider({ children }: ApplicationContextProviderProps) {
  const { dataSets } = useRouteLoaderData(ROOT_ROUTE_ID) as RootRouteData;
  const [entityTypes, setEntityTypes] = useState<EntityType[] | null>(null);
  const [lastDataSetId, setLastDataSetId] = useState<number | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [accountError, setAccountError] = useState<Error | null>(null);
  const [supportedFileExtensions, setSupportedFileExtensions] = useState<string[]>([]);
  const [isLoadingFileExtensions, setIsLoadingFileExtensions] = useState(true);
  const [fileExtensionsError, setFileExtensionsError] = useState<string | null>(null);
  const hasFetchedFileExtensions = useRef(false);
  const { pathname } = useLocation();

  const dataSetInPath = dataSets.find(({ id }) => id === extractDataSetIdFromPath(pathname));
  const dataSet = dataSetInPath
    ?? dataSets.find(({ id }) => id === lastDataSetId)
    ?? lastUsedDataSet(dataSets, entityTypes);
  const dataSetId = dataSet?.id ?? null;
  const agents = useDataSetAgents(dataSet?.permissions.includes(PERMISSIONS.AGENT.VIEW) ? dataSetId : null);

  // Until the entity types load, a workspace that the path doesn't name is a guess.
  const isDataSetKnown = !!dataSetInPath || entityTypes !== null;

  useEffect(() => {
    if (dataSetId !== null && isDataSetKnown) {
      setLastDataSetId(dataSetId);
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
    ...agents,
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
