import { ComponentType, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { createBrowserRouter, LoaderFunctionArgs, redirect, RouterProvider } from "react-router-dom";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { followThemeChanges } from "@/lib/theme.ts";
import { ErrorPage } from "@/pages/error.tsx";
import { ApiClient } from "@/lib/api.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { ApiError } from "@/lib/api-error.ts";
import { NO_DATA_SETS_PATH, ROOT_ROUTE_ID } from "@/lib/root-route.ts";
import { loadStartPage } from "@/lib/start-page.ts";
import { CONVERSATION_READERS, DATA_SET_PAGES, INSTANCE_PAGES } from "@/lib/permissions/pages.ts";
import { RequirePermission, RequirePermissionProps } from "@/components/util/require-permission.tsx";
import { Toaster } from "@/components/ui/sonner.tsx";
import { LoadingPage } from "@/pages/loading.tsx";
import { NotFoundPage } from "@/pages/not-found.tsx";

const api = new ApiClient(authenticationProviderInstance);

const loginLoader = async () => {
  return authenticationProviderInstance.isAuthenticated() ? redirect("/") : null;
};

const signOut = () => {
  // Not awaited: a late answer must not end the session of whoever signs in next.
  void api.logout();
  authenticationProviderInstance.logout();
  return redirect("/login");
};

const loginPath = (returnTo: string, sessionExpired: boolean) => {
  const params = new URLSearchParams({ next: returnTo });
  if (sessionExpired) {
    params.set("expired", "1");
  }
  return `/login?${params}`;
};

const pathOf = (url: { pathname: string; search: string }) => `${url.pathname}${url.search}`;

const signOutAndReturnToLogin = (request: Request) => {
  authenticationProviderInstance.logout();
  return redirect(loginPath(pathOf(new URL(request.url)), true));
};

const signedInLoader = <T,>(load: (request: Request) => Promise<T>) => async ({ request }: LoaderFunctionArgs) => {
  if (!authenticationProviderInstance.isAuthenticated()) {
    return redirect(loginPath(pathOf(new URL(request.url)), false));
  }

  try {
    return await load(request);
  } catch (loadError) {
    // A token that no longer authenticates would otherwise bounce between here and `loginLoader`.
    if (loadError instanceof ApiError && loadError.response.status === 401) {
      return signOutAndReturnToLogin(request);
    }
    throw loadError;
  }
};

const protectedLoginLoader = signedInLoader(async (request) => {
  return new URL(request.url).pathname === "/"
    ? redirect((await loadStartPage()).home)
    : { dataSets: await api.dataSets().getDataSets() };
});

const noAccessLoader = signedInLoader(async () => {
  const startPage = await loadStartPage();
  return startPage.home === NO_DATA_SETS_PATH ? startPage : redirect(startPage.home);
});

const onboardingLoader = signedInLoader(async () => {
  const account = await api.getAccount();
  return account.permissions.includes(PERMISSIONS.DATA_SET.ADD) ? account : redirect("/");
});

const page = (load: () => Promise<ComponentType>, access?: Omit<RequirePermissionProps, "children">) => async () => {
  const Page = await load();
  return { element: access ? <RequirePermission {...access}><Page /></RequirePermission> : <Page /> };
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
        // Every conversation opens here, a run's too. The page gates the new chat itself.
        path: '/data-sets/:id/chat',
        lazy: page(
          () => import("@/pages/data-sets/(id)/chat/index.tsx").then((m) => m.Chat),
          { dataSetAnyOf: CONVERSATION_READERS },
        ),
        children: [
          { path: 'new' },
          { path: 'new/:agent' },
          { path: ':chatId' }
        ]
      },
      {
        path: '/data-sets/:id/conversations',
        lazy: page(
          () => import("@/pages/data-sets/(id)/conversations.tsx").then((m) => m.ConversationsPage),
          { dataSetAnyOf: DATA_SET_PAGES.conversations },
        )
      },
      {
        path: '/data-sets/:id/history',
        loader: ({ params, request }) => redirect(`/data-sets/${params.id}/conversations${new URL(request.url).search}`),
      },
      {
        path: '/data-sets',
        lazy: page(
          () => import("@/pages/data-sets").then((m) => m.DataSetsIndex),
          { globalAnyOf: INSTANCE_PAGES["data-sets"] },
        )
      },
      {
        path: '/data-sets/new',
        lazy: page(
          () => import("@/pages/data-sets/new.tsx").then((m) => m.NewDataSet),
          { globalAnyOf: [PERMISSIONS.DATA_SET.ADD] },
        )
      },
      {
        path: '/data-sets/:id/edit',
        lazy: page(
          () => import("@/pages/data-sets/(id)/edit.tsx").then((m) => m.EditDataSet),
          { dataSetAccess: true },
        )
      },
      {
        path: '/data-sets/:id/users',
        lazy: page(
          () => import("@/pages/data-sets/(id)/users.tsx").then((m) => m.IndexDataSetUsers),
          { globalAnyOf: [PERMISSIONS.DATA_SET_ROLE.ASSIGN] },
        )
      },
      {
        path: '/data-sets/:id/integrations',
        lazy: page(
          () => import("@/pages/data-sets/(id)/integrations.tsx").then((m) => m.IndexDataSetIntegrations),
          { dataSetAnyOf: DATA_SET_PAGES.integrations },
        )
      },
      {
        path: '/data-sets/:id/entities/:slug',
        lazy: page(
          () => import("@/pages/data-sets/(id)/entities/[slug].tsx").then((m) => m.EntityRecordsPage),
          { dataSetAccess: true },
        )
      },
      {
        path: '/service-accounts',
        lazy: page(
          () => import("@/pages/service-accounts/index.tsx").then((m) => m.ApiConnectionIndex),
          { globalAnyOf: INSTANCE_PAGES["service-accounts"] },
        )
      },
      {
        path: '/users',
        lazy: page(
          () => import("@/pages/users").then((m) => m.UsersIndex),
          { globalAnyOf: INSTANCE_PAGES.users },
        )
      },
      {
        path: '/roles',
        lazy: page(
          () => import("@/pages/roles").then((m) => m.RolesIndex),
          { globalAnyOf: INSTANCE_PAGES.roles },
        )
      },
      {
        path: '/data-sets/:dataSetId/agents',
        lazy: page(
          () => import("@/pages/data-sets/(id)/agents").then((m) => m.default),
          { dataSetAnyOf: DATA_SET_PAGES.agents },
        )
      },
      {
        path: '/data-sets/:id/agents/:agentId',
        lazy: page(
          () => import("@/pages/data-sets/(id)/agents/(id)/index.tsx").then((m) => m.AgentDetailPage),
          { dataSetAnyOf: DATA_SET_PAGES.agents },
        ),
        children: [
          { index: true },
          { path: 'settings' },
        ]
      },
      {
        path: '/data-sets/:id/agentic-executions',
        lazy: page(
          () => import("@/pages/data-sets/(id)/agentic-executions/index.tsx").then((m) => m.AgenticExecutionsPage),
          { dataSetAnyOf: DATA_SET_PAGES["agentic-executions"] },
        )
      },
      {
        path: '/data-sets/:id/agentic-executions/:executionId',
        lazy: page(
          () => import("@/pages/data-sets/(id)/agentic-executions/(id)/index.tsx").then((m) => m.AgenticExecutionDetailPage),
          { dataSetAnyOf: DATA_SET_PAGES["agentic-executions"] },
        )
      },
      {
        path: '/data-sets/:id/always-on-agents',
        lazy: page(
          () => import("@/pages/data-sets/(id)/always-on-agents/index.tsx").then((m) => m.AlwaysOnAgentsPage),
          { dataSetAnyOf: DATA_SET_PAGES["always-on-agents"] },
        )
      },
      {
        path: '/data-sets/:id/always-on-agents/:instanceId',
        lazy: page(
          () => import("@/pages/data-sets/(id)/always-on-agents/(id)/index.tsx").then((m) => m.AlwaysOnInstanceDetailPage),
          { dataSetAnyOf: DATA_SET_PAGES["always-on-agents"] },
        )
      },
      {
        path: '/data-sets/:id/always-on-agents/:instanceId/events',
        lazy: page(
          () => import("@/pages/data-sets/(id)/always-on-agents/(id)/events/index.tsx").then((m) => m.AlwaysOnInstanceEventsPage),
          { dataSetAnyOf: DATA_SET_PAGES["always-on-agents"] },
        )
      },
      {
        path: '*',
        element: <NotFoundPage />
      }
    ]
  },
  {
    path: "/login",
    lazy: page(() => import("@/pages/login.tsx").then((m) => m.LoginPage)),
    loader: loginLoader,
    action: signOut,
    errorElement: <ErrorPage />
  },
  {
    path: "/oauth/complete",
    lazy: page(() => import("@/pages/oauth-complete.tsx").then((m) => m.OAuthCompletePage)),
    errorElement: <ErrorPage />
  },
  {
    path: NO_DATA_SETS_PATH,
    lazy: page(() => import("@/pages/no-data-sets.tsx").then((m) => m.NoDataSets)),
    loader: noAccessLoader,
    errorElement: <ErrorPage />
  },
  {
    path: "/onboarding",
    lazy: page(() => import("@/pages/onboarding").then((m) => m.OnboardingIndex)),
    loader: onboardingLoader,
    errorElement: <ErrorPage />
  }
]);

authenticationProviderInstance.onSessionEnded((reason) => {
  if (window.location.pathname === "/login") {
    return;
  }
  const requested = router.state.navigation.location ?? router.state.location;
  void router.navigate(reason === "expired" ? loginPath(pathOf(requested), true) : "/login");
});

followThemeChanges();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} fallbackElement={<LoadingPage />} />
    <Toaster />
  </StrictMode>,
)
