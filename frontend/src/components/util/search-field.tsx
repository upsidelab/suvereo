import { ComponentPropsWithoutRef, forwardRef } from "react";
import { SearchIcon } from "lucide-react";
import { cn } from "@/lib/utils.ts";

interface SearchFieldProps extends ComponentPropsWithoutRef<"input"> {
  /** Shown as the placeholder, and read by screen readers. */
  label: string;
}

export const SearchField = forwardRef<HTMLInputElement, SearchFieldProps>(({ label, className, ...props }, ref) => (
  <label
    className={cn(
      "flex h-control items-center gap-2 rounded-control border border-line-input bg-surface-panel px-3 transition-colors duration-fast focus-within:border-ring focus-within:ring-1 focus-within:ring-ring",
      className,
    )}
  >
    <SearchIcon aria-hidden="true" className="size-4 shrink-0 text-icon" />
    <input
      ref={ref}
      placeholder={label}
      aria-label={label}
      className="min-w-0 flex-1 bg-transparent text-base text-fg-primary md:text-body outline-none placeholder:text-fg-placeholder [&::-webkit-search-cancel-button]:hidden"
      {...props}
    />
  </label>
));
SearchField.displayName = "SearchField";
