import { MoreHorizontal, SlidersHorizontal, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { AgentPermissions } from "./hooks/use-agent-permissions.ts";

interface AgentMenuProps {
  name: string;
  settingsPath: string;
  permissions: AgentPermissions;
  onDelete: () => void;
}

export function AgentMenu({ name, settingsPath, permissions: { canChange, canDelete }, onDelete }: AgentMenuProps) {
  if (!canChange && !canDelete) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" aria-label={`Actions for ${name}`}><MoreHorizontal aria-hidden="true" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {canChange && (
          <DropdownMenuItem asChild>
            <Link to={settingsPath}><SlidersHorizontal aria-hidden="true" />Agent settings</Link>
          </DropdownMenuItem>
        )}
        {canDelete && (
          <>
            {canChange && <DropdownMenuSeparator />}
            <DropdownMenuItem variant="destructive" onSelect={onDelete}><Trash2 aria-hidden="true" />Delete agent…</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
