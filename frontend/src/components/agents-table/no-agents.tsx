import { ReactNode } from "react";
import { EmptyState } from "@/components/util/empty-state.tsx";

const PURPOSE = "Agents answer people in Chat and do work for other systems. Each has its own instructions and tools.";

/** `addButton` is for people who can add one. */
export function NoAgents({ addButton }: { addButton?: ReactNode }) {
  return (
    <EmptyState
      illustration="no-agents"
      title="No agents yet"
      description={addButton ? PURPOSE : `${PURPOSE} Someone who manages this workspace can add one.`}
    >
      {addButton}
    </EmptyState>
  );
}
