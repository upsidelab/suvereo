import { ReactNode } from "react";
import { CircleAlertIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert.tsx";
import { AgentDetails } from "@/lib/types.ts";
import { describeProblem, SettingsProblem } from "./settings-problem.ts";

interface SettingsProblemAlertProps {
  agent: AgentDetails;
  problem: SettingsProblem;
  /** What leads to the fix, for people who can do it. */
  action?: ReactNode;
}

export function SettingsProblemAlert({ agent, problem, action }: SettingsProblemAlertProps) {
  return (
    <Alert status="danger">
      <CircleAlertIcon />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-60 break-words">
          <AlertTitle>
            {problem.kind === "plugin-missing" ? "This agent's plugin isn't installed" : "This agent's settings are no longer valid"}
          </AlertTitle>
          <AlertDescription>{describeProblem(problem, agent)}</AlertDescription>
        </div>
        {action}
      </div>
    </Alert>
  );
}
