import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { createBrowserRouter, LoaderFunctionArgs, redirect, RouterProvider } from "react-router-dom";
import { ChatHistory } from "@/pages/data-sets/(id)/history.tsx";
import { Chat } from "@/pages/data-sets/(id)/chat/index.tsx";
import { LoginPage } from "@/pages/login.tsx";
import { OAuthCompletePage } from "@/pages/oauth-complete.tsx";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { followThemeChanges } from "@/lib/theme.ts";
import { ApiConnectionIndex } from "@/pages/service-accounts/index.tsx";
import { NoDataSets } from "@/pages/no-data-sets.tsx";
import { ErrorPage } from "@/pages/error.tsx";
import { ApiClient } from "@/lib/api.ts";
import { NewDataSet } from "@/pages/data-sets/new.tsx";
import { DataSetsIndex } from "@/pages/data-sets";
import { EditDataSet } from "@/pages/data-sets/(id)/edit.tsx";
import { IndexDataSetUsers } from "@/pages/data-sets/(id)/users.tsx";
import { IndexDataSetIntegrations } from "@/pages/data-sets/(id)/integrations.tsx";
import { UsersIndex } from "@/pages/users";
import { RolesIndex } from "@/pages/roles";
import { OnboardingIndex } from "@/pages/onboarding";
import AgentsPage from "@/pages/data-sets/(id)/agents";
import { AgenticExecutionsPage } from "@/pages/data-sets/(id)/agentic-executions/index.tsx";
import { AlwaysOnAgentsPage } from "@/pages/data-sets/(id)/always-on-agents/index.tsx";
import { AlwaysOnInstanceDetailPage } from "@/pages/data-sets/(id)/always-on-agents/(id)/index.tsx";
import { AlwaysOnInstanceEventsPage } from "@/pages/data-sets/(id)/always-on-agents/(id)/events/index.tsx";
import { AgenticExecutionDetailPage } from "@/pages/data-sets/(id)/agentic-executions/(id)/index.tsx";
import { EntityRecordsPage } from "@/pages/data-sets/(id)/entities/[slug].tsx";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { ApiError } from "@/lib/api-error.ts";
import { NO_DATA_SETS_PATH, ROOT_ROUTE_ID } from "@/lib/root-route.ts";
import { homePath } from "@/lib/home.ts";
import { DATA_SET_PAGES, INSTANCE_PAGES } from "@/lib/permissions/pages.ts";
import { RequirePermission } from "@/components/util/require-permission.tsx";
import { Toaster } from "@/components/ui/sonner.tsx";
import { NotFoundPage } from "@/pages/not-found.tsx";

const api = new ApiClient(authenticationProviderInstance);

const loginLoader = async () => {
  return authenticationProviderInstance.isAuthenticated() ? redirect("/") : null;
};

const loginPath = (returnTo: string, sessionExpired: boolean) => {
  const params = new URLSearchParams({ next: returnTo });
  if (sessionExpired) {
    params.set("expired", "1");
  }
  return `/login?${params}`;
};

const pathOf = (url: URL | Location) => `${url.pathname}${url.search}`;

const signOutAndReturnToLogin = (request: Request) => {
  authenticationProviderInstance.logout();
  return redirect(loginPath(pathOf(new URL(request.url)), true));
};

const protectedLoginLoader = async ({ request }: LoaderFunctionArgs) => {
  if (!authenticationProviderInstance.isAuthenticated()) {
    return redirect(loginPath(pathOf(new URL(request.url)), false));
  }

  const isHome = new URL(request.url).pathname === "/";
  let apiDataSets, account;
  try {
    [apiDataSets, account] = await Promise.all([
      api.dataSets().getDataSets(),
      isHome ? api.getAccount() : null,
    ]);
  } catch (loadError) {
    // A token that no longer authenticates would otherwise bounce between here and `loginLoader`.
    if (loadError instanceof ApiError && loadError.response.status === 401) {
      return signOutAndReturnToLogin(request);
    }
    throw loadError;
  }

  if (!apiDataSets) {
    return signOutAndReturnToLogin(request);
  }

  return account ? redirect(homePath(apiDataSets, account)) : { dataSets: apiDataSets };
};

const router = createBrowserRouter([
  {
    id: ROOT_ROUTE_ID,
    path: "/",
    element: <App />,
    loader: protectedLoginLoader,
    // The root match never changes id, so its loader would otherwise run on full loads only -
    // leaving its redirects unenforced and its data sets stale after a mutation.
    shouldRevalidate: () => true,
    errorElement: <ErrorPage />,
    children: [
      {
        // Conversations open here too, so the page takes the codes of both.
        path: '/data-sets/:id/chat',
        element: (
          <RequirePermission dataSetAnyOf={DATA_SET_PAGES.history}>
            <Chat />
          </RequirePermission>
        ),
        children: [
          { path: 'new' },
          { path: 'new/:agent' },
          { path: ':chatId' }
        ]
      },
      {
        path: '/data-sets/:id/history',
        element: (
          <RequirePermission dataSetAnyOf={DATA_SET_PAGES.history}>
            <ChatHistory />
          </RequirePermission>
        )
      },
      {
        path: '/data-sets',
        element: (
          <RequirePermission globalAnyOf={INSTANCE_PAGES["data-sets"]}>
            <DataSetsIndex />
          </RequirePermission>
        )
      },
      {
        path: '/data-sets/new',
        element: (
          <RequirePermission globalAnyOf={[PERMISSIONS.DATA_SET.ADD]}>
            <NewDataSet />
          </RequirePermission>
        )
      },
      {
        path: '/data-sets/:id/edit',
        element: (
          <RequirePermission dataSetAccess>
            <EditDataSet />
          </RequirePermission>
        )
      },
      {
        path: '/data-sets/:id/users',
        element: (
          <RequirePermission globalAnyOf={[PERMISSIONS.DATA_SET_ROLE.ASSIGN]}>
            <IndexDataSetUsers />
          </RequirePermission>
        )
      },
      {
        path: '/data-sets/:id/integrations',
        element: (
          <RequirePermission dataSetAnyOf={DATA_SET_PAGES.integrations}>
            <IndexDataSetIntegrations />
          </RequirePermission>
        )
      },
      {
        path: '/data-sets/:id/entities/:slug',
        element: (
          <RequirePermission dataSetAccess>
            <EntityRecordsPage />
          </RequirePermission>
        )
      },
      {
        path: '/service-accounts',
        element: (
          <RequirePermission globalAnyOf={INSTANCE_PAGES["service-accounts"]}>
            <ApiConnectionIndex />
          </RequirePermission>
        )
      },
      {
        path: '/users',
        element: (
          <RequirePermission globalAnyOf={INSTANCE_PAGES.users}>
            <UsersIndex />
          </RequirePermission>
        )
      },
      {
        path: '/roles',
        element: (
          <RequirePermission globalAnyOf={INSTANCE_PAGES.roles}>
            <RolesIndex />
          </RequirePermission>
        )
      },
      {
        path: '/data-sets/:dataSetId/agents',
        element: (
          <RequirePermission dataSetAnyOf={DATA_SET_PAGES.agents}>
            <AgentsPage />
          </RequirePermission>
        )
      },
      {
        path: '/data-sets/:id/agentic-executions',
        element: (
          <RequirePermission dataSetAnyOf={DATA_SET_PAGES["agentic-executions"]}>
            <AgenticExecutionsPage />
          </RequirePermission>
        )
      },
      {
        path: '/data-sets/:id/agentic-executions/:executionId',
        element: (
          <RequirePermission dataSetAnyOf={DATA_SET_PAGES["agentic-executions"]}>
            <AgenticExecutionDetailPage />
          </RequirePermission>
        )
      },
      {
        path: '/data-sets/:id/always-on-agents',
        element: (
          <RequirePermission dataSetAnyOf={DATA_SET_PAGES["always-on-agents"]}>
            <AlwaysOnAgentsPage />
          </RequirePermission>
        )
      },
      {
        path: '/data-sets/:id/always-on-agents/:instanceId',
        element: (
          <RequirePermission dataSetAnyOf={DATA_SET_PAGES["always-on-agents"]}>
            <AlwaysOnInstanceDetailPage />
          </RequirePermission>
        )
      },
      {
        path: '/data-sets/:id/always-on-agents/:instanceId/events',
        element: (
          <RequirePermission dataSetAnyOf={DATA_SET_PAGES["always-on-agents"]}>
            <AlwaysOnInstanceEventsPage />
          </RequirePermission>
        )
      },
      {
        path: NO_DATA_SETS_PATH,
        element: <NoDataSets />
      },
      {
        path: '*',
        element: <NotFoundPage />
      }
    ]
  },
  {
    path: "/login",
    element: <LoginPage />,
    loader: loginLoader
  },
  {
    path: "/oauth/complete",
    element: <OAuthCompletePage />
  },
  {
    path: "/onboarding",
    element: <OnboardingIndex />,
    errorElement: <ErrorPage />
  }
]);

authenticationProviderInstance.onSessionEnded((reason) => {
  if (window.location.pathname === "/login") {
    return;
  }
  void router.navigate(reason === "expired" ? loginPath(pathOf(window.location), true) : "/login");
});

followThemeChanges();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
    <Toaster />
  </StrictMode>,
)
