import { KeyboardEvent, PointerEvent, useRef, useState } from "react";
import { useLocation, useMatches, useNavigate } from "react-router-dom";
import { ChevronsUpDownIcon, DatabaseIcon, PlusIcon, SearchIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { SidebarMenuButton } from "@/components/ui/sidebar.tsx";
import { WorkspaceTile } from "@/components/navigation/workspace-tile.tsx";
import { dataSetHome, dataSetSettings } from "@/lib/home.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { canOpenPage, DATA_SET_PAGES, INSTANCE_PAGES } from "@/lib/permissions/pages.ts";
import { DataSet } from "@/lib/types.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";

const SEARCH_FROM = 8;

function samePageIn(dataSet: DataSet, pathname: string): string | null {
  const [, section, entitySlug] = pathname.match(/^\/data-sets\/\d+\/([^/]+)(?:\/([^/]+))?/) ?? [];
  const base = `/data-sets/${dataSet.id}`;
  if (section in DATA_SET_PAGES) {
    const codes = DATA_SET_PAGES[section as keyof typeof DATA_SET_PAGES];
    return canOpenPage(codes, dataSet.permissions) ? `${base}/${section === "chat" ? "chat/new" : section}` : null;
  }
  if (section === "entities" && entitySlug) {
    return `${base}/entities/${entitySlug}`;
  }
  return section === "edit" || section === "users" ? `${base}/${section}` : null;
}

function CurrentWorkspace({ name }: { name: string }) {
  return (
    <>
      <WorkspaceTile name={name} isCurrent />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-caption text-fg-tertiary">Workspace</span>
        <span title={name} className="truncate font-medium text-fg-primary">{name}</span>
      </span>
    </>
  );
}

export function DataSetSelector() {
  const { dataSets, entityTypes, currentDataSet, setDataSetId, hasPermission } = useApplicationContext()!;
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isPageMissing = useMatches().some(({ params }) => "*" in params);
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const canAdd = hasPermission(PERMISSIONS.DATA_SET.ADD);
  const canManage = INSTANCE_PAGES["data-sets"].some((code) => hasPermission(code));

  if (!currentDataSet) {
    return null;
  }

  if (dataSets.length === 1 && !canManage) {
    return (
      <div className="flex h-12 items-center gap-3 overflow-hidden whitespace-nowrap px-2 text-body group-data-[state=collapsed]:px-1">
        <CurrentWorkspace name={currentDataSet.name} />
      </div>
    );
  }

  const hasSearch = dataSets.length >= SEARCH_FROM;
  const term = query.trim().toLowerCase();
  const matches = [currentDataSet, ...dataSets.filter((dataSet) => dataSet !== currentDataSet)]
    .filter((dataSet) => dataSet.name.toLowerCase().includes(term));

  const pageToOpen = (dataSet: DataSet) =>
    (isPageMissing ? null : samePageIn(dataSet, pathname))
    ?? dataSetHome(dataSet, entityTypes)
    ?? dataSetSettings(dataSet.id!, hasPermission);

  const switchTo = (dataSet: DataSet) => {
    const page = pageToOpen(dataSet);
    if (dataSet === currentDataSet || !page) {
      return;
    }
    setDataSetId(dataSet.id!);
    navigate(page);
  };

  const firstMatch = () => listRef.current?.querySelector<HTMLElement>("[role=menuitemradio]:not([data-disabled])");

  const onSearchKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      firstMatch()?.focus();
    } else if (event.key === "Enter" && term) {
      firstMatch()?.click();
    } else if (event.key.length === 1) {
      // The menu would take the letter for its own type-ahead.
      event.stopPropagation();
    }
  };

  const onListKeyDown = (event: KeyboardEvent) => {
    if (hasSearch && event.key === "ArrowUp" && document.activeElement === firstMatch()) {
      event.preventDefault();
      searchRef.current?.focus();
    }
  };

  // Radix focuses the item under the pointer, which would take the caret out of the search field.
  const keepSearchFocused = (event: PointerEvent) => {
    if (document.activeElement === searchRef.current) {
      event.preventDefault();
    }
  };
  const itemProps = {
    onPointerMove: keepSearchFocused,
    onPointerLeave: keepSearchFocused,
    className: "hover:bg-surface-hover",
  };

  return (
    <DropdownMenu onOpenChange={() => setQuery("")}>
      <DropdownMenuTrigger asChild>
        <SidebarMenuButton size="lg" tooltip={`Workspace: ${currentDataSet.name}`}>
          <CurrentWorkspace name={currentDataSet.name} />
          <ChevronsUpDownIcon />
        </SidebarMenuButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[272px]">
        {hasSearch && (
          <label className="flex h-9 items-center gap-2 rounded-control border border-line-input bg-surface-panel px-3 transition-colors duration-fast focus-within:border-ring focus-within:ring-1 focus-within:ring-ring">
            <SearchIcon className="size-4 shrink-0 text-icon" />
            <input
              ref={searchRef}
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={onSearchKeyDown}
              placeholder="Find a workspace"
              aria-label="Find a workspace"
              className="min-w-0 flex-1 bg-transparent text-body text-fg-primary outline-none placeholder:text-fg-placeholder"
            />
          </label>
        )}
        <DropdownMenuLabel>{hasSearch ? `Workspaces · ${dataSets.length}` : "Workspaces"}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          ref={listRef}
          value={String(currentDataSet.id)}
          onKeyDown={onListKeyDown}
          className="max-h-64 overflow-y-auto"
        >
          {matches.map((dataSet) => (
            <DropdownMenuRadioItem
              key={dataSet.id}
              value={String(dataSet.id)}
              disabled={dataSet !== currentDataSet && !pageToOpen(dataSet)}
              onSelect={() => switchTo(dataSet)}
              {...itemProps}
            >
              <WorkspaceTile name={dataSet.name} size="sm" isCurrent={dataSet === currentDataSet} />
              <span title={dataSet.name} className="truncate">{dataSet.name}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {matches.length === 0 && (
          <p role="status" className="break-words px-2 py-1.5 text-small text-fg-tertiary">
            No workspace matches “{query.trim()}”.
          </p>
        )}
        {canManage && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => navigate("/data-sets")} {...itemProps}>
              <DatabaseIcon />
              Manage workspaces
            </DropdownMenuItem>
          </>
        )}
        {canAdd && (
          <DropdownMenuItem onSelect={() => navigate("/data-sets/new")} {...itemProps}>
            <PlusIcon />
            New workspace
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
