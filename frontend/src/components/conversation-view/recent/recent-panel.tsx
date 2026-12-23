import { ArrowRightIcon, PanelLeftCloseIcon, SquarePenIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button.tsx";
import { ButtonWithTooltip } from "@/components/ui/button-with-tooltip.tsx";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet.tsx";
import { RecentList, type RecentListProps } from "./recent-list.tsx";
import type { RecentPanelState } from "./use-recent-panel.ts";

export interface RecentPanelProps extends RecentListProps {
  panel: RecentPanelState;
}

function RecentContent({ panel, ...list }: RecentPanelProps) {
  const { dataSetId } = list;

  return (
    <nav aria-label="Recent chats" className="flex h-full flex-col px-2 py-3">
      <div className="flex shrink-0 items-center gap-1">
        <Link
          to={`/data-sets/${dataSetId}/chat/new`}
          className="flex h-8 min-w-0 flex-1 items-center gap-3 rounded-nav px-2.5 text-body text-fg-secondary transition-colors duration-fast focus-ring hover:bg-surface-hover hover:text-fg-primary"
        >
          <SquarePenIcon className="size-4 text-icon" />
          New chat
        </Link>
        <ButtonWithTooltip
          ref={panel.isBeside ? panel.toggleRef : undefined}
          variant="ghost"
          size="icon-sm"
          tooltip="Hide recent"
          onClick={panel.hide}
          className="ml-auto shrink-0"
        >
          <PanelLeftCloseIcon />
        </ButtonWithTooltip>
      </div>
      <div className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        <RecentList {...list} />
      </div>
      <Button asChild variant="ghost" size="sm" className="shrink-0 self-start">
        <Link to={`/data-sets/${dataSetId}/conversations`}>
          All conversations
          <ArrowRightIcon />
        </Link>
      </Button>
    </nav>
  );
}

/** The person's own chats, beside the conversation or, where there is no room, in a sheet over it. */
export function RecentPanel(props: RecentPanelProps) {
  const { panel } = props;

  if (panel.isBeside) {
    return (
      <div className="w-[216px] shrink-0 bg-surface-side">
        <RecentContent {...props} />
      </div>
    );
  }

  return (
    <Sheet open={panel.isSheetOpen} onOpenChange={(isOpen) => (isOpen ? panel.show() : panel.hide())}>
      <SheetContent
        side="left"
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          // On the first button it would open that button's tooltip over the list.
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          panel.returnFocus();
        }}
        className="w-72 bg-surface-side p-0 outline-none [&>button]:hidden"
      >
        <SheetTitle className="sr-only">Recent chats</SheetTitle>
        <RecentContent {...props} />
      </SheetContent>
    </Sheet>
  );
}
