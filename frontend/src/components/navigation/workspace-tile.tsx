import { Avatar, AvatarFallback } from "@/components/ui/avatar.tsx";
import { initialsFrom } from "@/lib/people.ts";

export interface WorkspaceTileProps {
  name: string;
  size?: "default" | "sm";
  isCurrent?: boolean;
}

export function WorkspaceTile({ name, size = "default", isCurrent = false }: WorkspaceTileProps) {
  return (
    <Avatar
      aria-hidden="true"
      tone={isCurrent ? "agent" : "neutral"}
      shape="square"
      className={size === "sm" ? "size-5 rounded-badge text-[8px] leading-none" : undefined}
    >
      <AvatarFallback>{initialsFrom(...name.split(/\s+/)) ?? "?"}</AvatarFallback>
    </Avatar>
  );
}
