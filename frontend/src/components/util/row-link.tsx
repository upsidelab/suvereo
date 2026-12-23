import { Link, LinkProps } from "react-router-dom";
import { cn } from "@/lib/utils.ts";

/** The title of a table row, as a link that covers the whole row. The row has to be `relative`. */
export function RowLink({ className, ...props }: LinkProps) {
  return (
    <Link
      className={cn(
        "truncate text-body font-medium outline-none after:absolute after:inset-0 after:rounded-nav after:-outline-offset-2 focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-ring",
        className,
      )}
      {...props}
    />
  );
}
