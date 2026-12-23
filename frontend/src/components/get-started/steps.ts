import { LucideIcon, MessageCircle, Plug, Users } from "lucide-react";
import { newChatPath } from "@/components/agent/agent-paths.ts";
import { Agent, DataSet } from "@/lib/types.ts";

export type StepKey = "integrations" | "chat" | "access";

/** Whether each step that applies here is done, in the order to do them. */
export type StepStates = [key: StepKey, isDone: boolean][];

export interface Step {
  icon: LucideIcon;
  title: string;
  description: string;
  action: string;
  path: string;
  /** What is left of it when it's done. */
  doneTitle: string;
}

export function stepOf(key: StepKey, { id, name }: DataSet, agents: Agent[]): Step {
  const onlyAgent = agents.length === 1 ? agents[0] : null;
  switch (key) {
    case "integrations":
      return {
        icon: Plug,
        title: "Connect integrations",
        description: "Add an integration so agents can answer from your systems and use their tools.",
        action: "Add integration",
        path: `/data-sets/${id}/integrations`,
        doneTitle: "Integrations connected",
      };
    case "chat":
      return {
        icon: MessageCircle,
        title: "Try it in Chat",
        description: `Ask ${onlyAgent ? onlyAgent.name : "an agent"} a question and see which tools it uses.`,
        action: "Open Chat",
        path: onlyAgent ? newChatPath(id!, onlyAgent.id) : `/data-sets/${id}/chat/new`,
        doneTitle: "Tried in Chat",
      };
    case "access":
      return {
        icon: Users,
        title: "Give people access",
        description: `Choose who can use ${name} and what each person can do.`,
        action: "Add people",
        path: `/data-sets/${id}/users`,
        doneTitle: "People have access",
      };
  }
}
