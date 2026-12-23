import { cn } from "@/lib/utils.ts";
import connected from "@/assets/illustrations/connected.png";
import connectedDark from "@/assets/illustrations/connected-dark.png";
import emptyList from "@/assets/illustrations/empty-list.png";
import emptyListDark from "@/assets/illustrations/empty-list-dark.png";
import noAccess from "@/assets/illustrations/no-access.png";
import noAccessDark from "@/assets/illustrations/no-access-dark.png";
import noConversations from "@/assets/illustrations/no-conversations.png";
import noConversationsDark from "@/assets/illustrations/no-conversations-dark.png";
import noAgents from "@/assets/illustrations/no-agents.png";
import noAgentsDark from "@/assets/illustrations/no-agents-dark.png";
import noIntegrations from "@/assets/illustrations/no-integrations.png";
import noIntegrationsDark from "@/assets/illustrations/no-integrations-dark.png";
import noRuns from "@/assets/illustrations/no-runs.png";
import noRunsDark from "@/assets/illustrations/no-runs-dark.png";
import noSearchResults from "@/assets/illustrations/no-search-results.png";
import noSearchResultsDark from "@/assets/illustrations/no-search-results-dark.png";
import somethingWentWrong from "@/assets/illustrations/something-went-wrong.png";
import somethingWentWrongDark from "@/assets/illustrations/something-went-wrong-dark.png";

const SCENES = {
  connected: { light: connected, dark: connectedDark },
  "empty-list": { light: emptyList, dark: emptyListDark },
  "no-access": { light: noAccess, dark: noAccessDark },
  "no-conversations": { light: noConversations, dark: noConversationsDark },
  "no-agents": { light: noAgents, dark: noAgentsDark },
  "no-integrations": { light: noIntegrations, dark: noIntegrationsDark },
  "no-runs": { light: noRuns, dark: noRunsDark },
  "no-search-results": { light: noSearchResults, dark: noSearchResultsDark },
  "something-went-wrong": { light: somethingWentWrong, dark: somethingWentWrongDark },
} as const;

export type IllustrationScene = keyof typeof SCENES;

export interface IllustrationProps {
  scene: IllustrationScene;
  className?: string;
}

// Lazy loading keeps the browser from fetching the render hidden by the other theme.
export function Illustration({ scene, className }: IllustrationProps) {
  const { light, dark } = SCENES[scene];
  return (
    <span aria-hidden="true" className={cn("block size-32 shrink-0", className)}>
      <img src={light} alt="" loading="lazy" className="size-full object-contain dark:hidden" />
      <img src={dark} alt="" loading="lazy" className="hidden size-full object-contain dark:block" />
    </span>
  );
}
