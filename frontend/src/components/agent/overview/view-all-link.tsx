import { ArrowRightIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button.tsx";

/** `what` is for screen readers, which meet the link apart from its heading. */
export function ViewAllLink({ to, what }: { to: string; what: string }) {
  return (
    <Button asChild variant="link" size="sm" className="-mr-3">
      <Link to={to}>View all<span className="sr-only"> {what}</span><ArrowRightIcon aria-hidden="true" /></Link>
    </Button>
  );
}
