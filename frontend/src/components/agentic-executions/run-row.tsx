import { Link } from "react-router-dom";
import { ArrowRight, Copy, MoreHorizontal, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { failureOf, runTitle, shortTimes, starterName, statusOf } from "@/components/agentic-executions/runs.ts";
import { Button } from "@/components/ui/button.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { TableCell, TableRow } from "@/components/ui/table.tsx";
import { StatusIndicator } from "@/components/util/status-indicator.tsx";
import { AgenticExecution } from "@/lib/types.ts";

interface RunRowProps {
  run: AgenticExecution;
  path: string;
  /** Left out when every row has the same one. */
  agentName?: string;
  showsStarter: boolean;
  /** Left out when this person or agent can't do the run again. */
  onRunAgain?: () => void;
  onMenuOpenChange: (open: boolean) => void;
}

export function RunRow({ run, path, agentName, showsStarter, onRunAgain, onMenuOpenChange }: RunRowProps) {
  const starter = showsStarter && `${agentName ? "by" : "Started by"} ${starterName(run)}`;
  const details = [`Run #${run.id}`, agentName, starter].filter(Boolean).join(" · ");
  const status = <StatusIndicator {...statusOf(run)} detail={failureOf(run)?.reason} />;

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(run.id.toString());
      toast.success("Run ID copied");
    } catch {
      toast.error("The run ID couldn't be copied");
    }
  };

  return (
    <TableRow className="relative">
      <TableCell className="max-w-0">
        <div className="flex flex-col gap-0.5">
          <Link
            to={path}
            className="truncate text-body font-medium outline-none after:absolute after:inset-0 after:rounded-nav after:-outline-offset-2 focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-ring"
          >
            {run.execution_name}
            <span className="sr-only"> #{run.id}</span>
          </Link>
          <span className="text-fg-tertiary lg:truncate">{details}</span>
        </div>
        <div className="mt-3 flex flex-col gap-1 lg:hidden">
          {status}
          <span className="text-fg-tertiary">{shortTimes(run)}</span>
        </div>
      </TableCell>
      <TableCell className="max-w-0 max-lg:hidden">{status}</TableCell>
      <TableCell className="whitespace-nowrap text-fg-tertiary max-lg:hidden">{shortTimes(run)}</TableCell>
      <TableCell className="text-right max-lg:align-top">
        <DropdownMenu onOpenChange={onMenuOpenChange}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" className="relative" aria-label={`Actions for ${runTitle(run)}`}>
              <MoreHorizontal aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link to={path}><ArrowRight aria-hidden="true" />Open</Link>
            </DropdownMenuItem>
            {onRunAgain && (
              <DropdownMenuItem onSelect={onRunAgain}><RefreshCw aria-hidden="true" />Run again</DropdownMenuItem>
            )}
            {window.isSecureContext && (
              <DropdownMenuItem onSelect={copyId}><Copy aria-hidden="true" />Copy run ID</DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
}
