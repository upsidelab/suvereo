import { ChevronDownIcon, SparklesIcon } from "lucide-react";
import { Avatar } from "@/components/ui/avatar.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import type { Agent } from "@/lib/types.ts";
import { cn } from "@/lib/utils.ts";

export function AgentTile({ className }: { className?: string }) {
  return (
    <Avatar tone="agent" shape="square" className={cn("size-[22px] items-center justify-center", className)}>
      <SparklesIcon className="size-1/2 text-current" />
    </Avatar>
  );
}

/** Who a conversation is with. A conversation stays with its agent, so there is nothing to pick. */
export function AgentName({ name }: { name: string }) {
  return (
    <p className="flex h-8 min-w-0 items-center gap-2 px-1 text-small font-medium text-fg-secondary">
      <AgentTile />
      <span className="truncate" title={name}>{name}</span>
    </p>
  );
}

export interface AgentPickerProps {
  agents: Agent[];
  value: Agent;
  disabled: boolean;
  onChange: (agentId: string) => void;
}

export function AgentPicker({ agents, value, disabled, onChange }: AgentPickerProps) {
  if (agents.length === 1) return <AgentName name={value.name} />;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled}
          aria-label={`Agent: ${value.name}`}
          className="h-8 min-w-0 shrink gap-2 pl-1 pr-2.5 text-fg-secondary"
        >
          <AgentTile />
          <span className="truncate">{value.name}</span>
          <ChevronDownIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="max-h-[min(20rem,var(--radix-dropdown-menu-content-available-height))] w-72 max-w-[calc(100vw-2rem)] overflow-y-auto"
      >
        <DropdownMenuRadioGroup value={String(value.id)} onValueChange={onChange}>
          {agents.map(({ id, name }) => (
            <DropdownMenuRadioItem key={id} value={String(id)}>
              <span className="min-w-0 break-words">{name}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
