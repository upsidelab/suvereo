import { useState } from "react";
import { Plus } from "lucide-react";
import { useCanStartRuns } from "@/components/agentic-executions/hooks/use-can-start-runs.ts";
import { NewRunDialog } from "@/components/agentic-executions/new-run-dialog.tsx";
import { useRunTypes } from "@/components/agentic-executions/run-types.ts";
import { Button } from "@/components/ui/button.tsx";

export function NewRunButton() {
  const canStartRuns = useCanStartRuns();
  const { isEmpty } = useRunTypes(canStartRuns);
  const [isOpen, setIsOpen] = useState(false);

  if (!canStartRuns || isEmpty) return null;

  return (
    <>
      <Button onClick={() => setIsOpen(true)}><Plus aria-hidden="true" />New run</Button>
      <NewRunDialog open={isOpen} onOpenChange={setIsOpen} />
    </>
  );
}
