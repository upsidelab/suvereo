import { ReactNode, useRef } from "react";
import { ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { cn } from "@/lib/utils.ts";

export interface FilterOption {
  value: string;
  label: string;
}

interface FilterMenuProps {
  label: string;
  value: string;
  options: FilterOption[];
  onValueChange: (value: string) => void;
  /** Shown while no option has the value. */
  fallback?: string;
  /** Puts a button beside the filter that takes it away. */
  clear?: { label: string; onClear: () => void };
  /** Goes under the options. */
  children?: ReactNode;
}

/** A filter of a list: a button that names its value, and a menu to pick another one. */
export function FilterMenu({ label, value, options, onValueChange, fallback, clear, children }: FilterMenuProps) {
  const trigger = useRef<HTMLButtonElement>(null);
  const shown = options.find((option) => option.value === value)?.label ?? fallback;

  const onClear = () => {
    trigger.current?.focus();
    clear?.onClear();
  };

  return (
    <div className="flex min-w-0">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            ref={trigger}
            variant="outline"
            size="sm"
            className={cn("relative h-8 min-w-0", clear && "rounded-r-none border-r-0 pr-1.5 focus-visible:z-10")}
          >
            <span className="max-w-60 truncate">{label}: {shown}</span>
            {!clear && <ChevronDown aria-hidden="true" />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="max-h-[var(--radix-dropdown-menu-content-available-height)] max-w-xs overflow-y-auto"
        >
          <DropdownMenuRadioGroup value={value} onValueChange={onValueChange}>
            {options.map((option) => (
              <DropdownMenuRadioItem key={option.value} value={option.value}>
                <span className="truncate">{option.label}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          {children}
        </DropdownMenuContent>
      </DropdownMenu>
      {clear && (
        <Button
          variant="outline"
          size="sm"
          className="relative h-8 rounded-l-none border-l-0 pl-1.5 pr-2.5 focus-visible:z-10"
          aria-label={clear.label}
          onClick={onClear}
        >
          <X aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}
