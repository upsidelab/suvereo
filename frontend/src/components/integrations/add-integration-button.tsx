import { Fragment, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { Button, ButtonProps } from "@/components/ui/button.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { IntegrationType } from "@/lib/types.ts";
import { IntegrationTypes } from "./hooks/use-integration-types.ts";

function groupsOf(types: IntegrationType[]): [name: string, types: IntegrationType[]][] {
  const groups = new Map<string, IntegrationType[]>();
  types.forEach((type) => {
    groups.set(type.integration_type_name, [...(groups.get(type.integration_type_name) ?? []), type]);
  });
  return [...groups];
}

interface TypeGroupsProps {
  types: IntegrationType[];
  onPick: (type: IntegrationType) => void;
}

function TypeGroups({ types, onPick }: TypeGroupsProps) {
  const groups = groupsOf(types);
  return groups.map(([name, members], index) => {
    const isNamedLikeItsOnlyType = members.length === 1 && members[0].name === name;
    return (
      <Fragment key={name}>
        {index > 0 && <DropdownMenuSeparator />}
        <DropdownMenuGroup aria-label={name}>
          {groups.length > 1 && !isNamedLikeItsOnlyType && <DropdownMenuLabel>{name}</DropdownMenuLabel>}
          {members.map((type) => (
            <DropdownMenuItem key={type.type} onSelect={() => onPick(type)}>{type.name}</DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </Fragment>
    );
  });
}

interface AddIntegrationButtonProps extends Pick<ButtonProps, "variant"> {
  integrationTypes: IntegrationTypes;
  onPick: (type: IntegrationType) => void;
}

export function AddIntegrationButton({ integrationTypes, onPick, variant }: AddIntegrationButtonProps) {
  const { types, isLoading, hasFailed, retry } = integrationTypes;
  const [isOpen, setIsOpen] = useState(false);
  const onlyType = types.length === 1 ? types[0] : null;

  // The menu can be open already when the types arrive.
  useEffect(() => {
    if (!isOpen || !onlyType) return;
    setIsOpen(false);
    onPick(onlyType);
  }, [isOpen, onlyType, onPick]);

  return (
    <DropdownMenu open={isOpen && !onlyType} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger
        asChild
        // A menu opens on press, a dialog on click like any other. Without the press the button has no focus to get back.
        {...(onlyType && {
          "aria-haspopup": "dialog",
          onPointerDown: (event) => event.preventDefault(),
          onClick: (event) => {
            event.currentTarget.focus();
            onPick(onlyType);
          },
        })}
      >
        <Button variant={variant}><Plus aria-hidden="true" />Add integration</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="max-h-[var(--radix-dropdown-menu-content-available-height)] min-w-52 max-w-xs overflow-y-auto"
      >
        {isLoading && <DropdownMenuItem disabled>Loading the types…</DropdownMenuItem>}
        {hasFailed && (
          <>
            <DropdownMenuLabel>The types didn't load</DropdownMenuLabel>
            <DropdownMenuItem
              onSelect={(event) => {
                event.preventDefault();
                retry();
              }}
            >
              Try again
            </DropdownMenuItem>
          </>
        )}
        <TypeGroups types={types} onPick={onPick} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
