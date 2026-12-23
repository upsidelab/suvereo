import { useEffect, useState } from "react";
import { CheckIcon, CopyIcon, XIcon } from "lucide-react";
import { ButtonWithTooltip } from "@/components/ui/button-with-tooltip.tsx";
import { cn } from "@/lib/utils.ts";

const ICONS = { idle: CopyIcon, copied: CheckIcon, failed: XIcon };
const SHOW_OUTCOME_MS = 2000;

export interface CopyButtonProps {
  label: string;
  getText: () => string;
  className?: string;
}

export function CopyButton({ label, getText, className }: CopyButtonProps) {
  const [state, setState] = useState<keyof typeof ICONS>("idle");
  const Icon = ICONS[state];
  const outcome = { idle: "", copied: "Copied", failed: "Couldn't copy" }[state];

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), SHOW_OUTCOME_MS);
    return () => clearTimeout(timer);
  }, [state]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(getText());
      setState("copied");
    } catch {
      setState("failed");
    }
  };

  return (
    <>
      <ButtonWithTooltip
        type="button"
        variant="ghost"
        size="icon-sm"
        tooltip={outcome || label}
        onClick={copy}
        className={cn("shrink-0", className)}
      >
        <Icon />
      </ButtonWithTooltip>
      <span role="status" className="sr-only">{outcome}</span>
    </>
  );
}
