import { MessageCircle, MoreHorizontal, SlidersHorizontal, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { agentSettingsPath, newChatPath } from "./agent-paths.ts";
import { AgentPermissions } from "./hooks/use-agent-permissions.ts";

function OpenChatItem({ path, obstacle }: { path: string; obstacle: string | null }) {
  if (!obstacle) {
    return <DropdownMenuItem asChild><Link to={path}><MessageCircle aria-hidden="true" />Open Chat</Link></DropdownMenuItem>;
  }
  // Not `disabled`, which the arrow keys skip, and the reason with it.
  return (
    <DropdownMenuItem aria-disabled="true" onSelect={(event) => event.preventDefault()} className="items-start text-fg-tertiary focus:text-fg-tertiary">
      <MessageCircle aria-hidden="true" className="mt-0.5" />
      <span className="flex flex-col">Open Chat <span className="text-small">{obstacle}</span></span>
    </DropdownMenuItem>
  );
}

interface AgentMenuProps {
  dataSetId: number;
  agent: { id: number; name: string };
  permissions: AgentPermissions;
  onDelete: () => void;
  /** For a row of a list, which has no Open Chat button or Settings tab of its own. */
  row?: { chatObstacle: string | null };
}

export function AgentMenu({ dataSetId, agent: { id, name }, permissions, onDelete, row }: AgentMenuProps) {
  const { canChange, canDelete, canConverse } = permissions;
  const hasSettings = canChange || !!row;
  if (!hasSettings && !canDelete) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant={row ? "ghost" : "outline"}
          size={row ? "icon-sm" : "icon"}
          aria-label={`Actions for ${name}`}
          className={row && "relative"}
        >
          <MoreHorizontal aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {row && canConverse && <OpenChatItem path={newChatPath(dataSetId, id)} obstacle={row.chatObstacle} />}
        {hasSettings && (
          <DropdownMenuItem asChild>
            <Link to={agentSettingsPath(dataSetId, id)}>
              <SlidersHorizontal aria-hidden="true" />{canChange ? "Agent settings" : "View settings"}
            </Link>
          </DropdownMenuItem>
        )}
        {canDelete && (
          <>
            {hasSettings && <DropdownMenuSeparator />}
            <DropdownMenuItem variant="destructive" onSelect={onDelete}><Trash2 aria-hidden="true" />Delete agent…</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
