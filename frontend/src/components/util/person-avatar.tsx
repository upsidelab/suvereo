import { Avatar, AvatarFallback } from "@/components/ui/avatar.tsx";
import { displayName, fullName, initialsOf, Person } from "@/lib/people.ts";
import { cn } from "@/lib/utils.ts";

export interface PersonAvatarProps {
  person: Person;
  className?: string;
}

export function PersonAvatar({ person, className }: PersonAvatarProps) {
  const hasName = fullName(person) !== "";
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <Avatar aria-hidden="true">
        <AvatarFallback>{initialsOf(person)}</AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-body font-medium text-fg-primary">{displayName(person)}</span>
        {hasName && <span className="truncate text-small text-fg-tertiary">{person.email}</span>}
      </div>
    </div>
  );
}
