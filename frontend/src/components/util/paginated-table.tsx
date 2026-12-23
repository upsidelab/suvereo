import { MouseEvent, ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { EmptyState } from "@/components/util/empty-state.tsx";
import { PaginatedResult } from "@/lib/types.ts";
import { isPastLastPage } from "@/lib/api-error.ts";
import { plural } from "@/lib/text.ts";
import { SkeletonLoader } from "@/components/util/skeleton-loader.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Table, TableBody, TableCaption, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious
} from "@/components/ui/pagination.tsx";
import RenderPaginationItems from "@/components/util/pagination-utils.tsx";

export const DEFAULT_PAGE_PARAM = "page";
export const PAGE_SIZE = 25;

interface PaginatedTableProps<T> {
  /** The signal says that a background refresh is no longer wanted. */
  loadItems: (page: number, signal?: AbortSignal) => Promise<PaginatedResult<T> | undefined>;
  itemsReloadDependencies?: unknown;
  /** Loads the rows again in the background when it changes: no skeleton, and the focus stays where it is. */
  refreshSignal?: number;
  /** Keeps the rows as they are, for an open menu in one of them; a refresh shows when it ends. */
  holdRows?: boolean;
  onItemsShown?: (items: PaginatedResult<T>) => void;
  /** The title of a plain empty state. */
  noItemsMessage?: string;
  /** For an empty list that needs more than a title. */
  emptyState?: ReactNode;
  /** The table's name for screen readers. */
  tableLabel?: string;
  /** What one row is, for the count: "conversation". */
  itemName?: string;
  tableFooter?: string;
  tableHeaders: ReactNode[];
  tableHeaderWidths?: string[];
  tableHeaderClassNames?: string[];
  tableRow: (item: T, index: number) => ReactNode;
  pageParamName?: string;
}

export function PaginatedTable<T>({
                                    loadItems,
                                    itemsReloadDependencies,
                                    refreshSignal,
                                    holdRows = false,
                                    onItemsShown,
                                    noItemsMessage,
                                    emptyState,
                                    tableLabel,
                                    itemName,
                                    tableHeaders,
                                    tableHeaderWidths,
                                    tableHeaderClassNames,
                                    tableRow,
                                    tableFooter,
                                    pageParamName = DEFAULT_PAGE_PARAM,
                                  }: PaginatedTableProps<T>) {
  const [items, setItems] = useState<T[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [totalItems, setTotalItems] = useState(0);
  const [loadedPage, setLoadedPage] = useState<number | null>(null);
  const [isPastEnd, setIsPastEnd] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [shownLoadItems, setShownLoadItems] = useState(() => loadItems);
  const [refreshedItems, setRefreshedItems] = useState<PaginatedResult<T> | null>(null);
  const pageWithItems = useRef<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const runningRefresh = useRef<AbortController | null>(null);
  const hadFocus = useRef(false);

  const [searchParams, setSearchParams] = useSearchParams();
  const requestedPage = Number(searchParams.get(pageParamName) ?? "1");
  const currentPage = Number.isInteger(requestedPage) && requestedPage > 1 ? requestedPage : 1;

  // The control that was used disappears while the next rows load, and would take the focus with it.
  const keepFocusInList = () => {
    if (listRef.current?.contains(document.activeElement)) {
      listRef.current.focus({ preventScroll: true });
    }
  };

  const handlePageChange = (page: number, event?: MouseEvent) => {
    event?.preventDefault();
    if (page === currentPage) return;
    keepFocusInList();
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      if (page > 1) next.set(pageParamName, page.toString());
      else next.delete(pageParamName);
      return next;
    });
  };
  const goToPage = useRef(handlePageChange);
  goToPage.current = handlePageChange;
  const reportItemsShown = useRef(onItemsShown);
  reportItemsShown.current = onItemsShown;

  useEffect(() => {
    let isCurrent = true;
    const loadData = async () => {
      setIsLoading(true);
      setHasFailed(false);
      setRefreshedItems(null);
      try {
        let loadedItems: PaginatedResult<T> | undefined;
        try {
          loadedItems = await loadItems(currentPage);
        } catch (error) {
          if (currentPage === 1 || !isPastLastPage(error)) throw error;
          loadedItems = { results: [], count: (await loadItems(1))?.count ?? 0 };
        }
        if (!isCurrent) return;
        const results = loadedItems?.results ?? [];
        const count = loadedItems?.count ?? 0;
        const pastEnd = currentPage > 1 && results.length === 0 && count > 0;
        if (pastEnd && pageWithItems.current === currentPage) {
          goToPage.current(Math.ceil(count / PAGE_SIZE));
          return;
        }
        pageWithItems.current = results.length > 0 ? currentPage : null;
        setItems(results);
        setTotalItems(count);
        setIsPastEnd(pastEnd);
        setLoadedPage(currentPage);
        setShownLoadItems(() => loadItems);
        reportItemsShown.current?.({ results, count });
      } catch (error) {
        console.error(error);
        if (isCurrent) setHasFailed(true);
      } finally {
        if (isCurrent) setIsLoading(false);
      }
    };

    loadData();
    return () => {
      isCurrent = false;
      runningRefresh.current?.abort();
      runningRefresh.current = null;
    };
  }, [currentPage, loadItems, itemsReloadDependencies, attempt]);

  const retry = () => {
    keepFocusInList();
    setAttempt(attempt + 1);
  };

  const totalPages = Math.ceil(totalItems / PAGE_SIZE);
  const firstItem = (currentPage - 1) * PAGE_SIZE + 1;
  const lastItem = Math.min(currentPage * PAGE_SIZE, totalItems);
  const itemRange = `${firstItem === lastItem ? firstItem : `${firstItem}–${lastItem}`} of ${totalItems}`;
  const itemCount = !itemName ? itemRange
    : totalPages > 1 ? `${itemRange} ${itemName}s` : plural(totalItems, itemName);
  const isFirstPage = currentPage === 1;
  const isLastPage = currentPage >= totalPages;
  const isShowingCurrentPage = !isLoading && loadedPage === currentPage && shownLoadItems === loadItems;

  const refresh = useRef(async () => {});
  refresh.current = async () => {
    if (!isShowingCurrentPage || hasFailed || isPastEnd || runningRefresh.current) return;
    const request = new AbortController();
    runningRefresh.current = request;
    const isCurrent = () => runningRefresh.current === request;
    try {
      const loadedItems = await loadItems(currentPage, request.signal);
      if (isCurrent() && loadedItems) setRefreshedItems(loadedItems);
    } catch (error) {
      // After any other failure the rows stay as they are until the next refresh.
      if (isCurrent() && isPastLastPage(error)) setAttempt((previous) => previous + 1);
    } finally {
      if (isCurrent()) runningRefresh.current = null;
    }
  };

  useEffect(() => {
    refresh.current();
  }, [refreshSignal]);

  useEffect(() => {
    if (!refreshedItems || holdRows) return;
    hadFocus.current = document.activeElement !== document.body;
    setItems(refreshedItems.results);
    setTotalItems(refreshedItems.count);
    setRefreshedItems(null);
    reportItemsShown.current?.(refreshedItems);
  }, [refreshedItems, holdRows]);

  // The row that had the focus may be gone after a refresh.
  useLayoutEffect(() => {
    if (hadFocus.current && document.activeElement === document.body) {
      listRef.current?.focus({ preventScroll: true });
    }
    hadFocus.current = false;
  }, [items]);

  const content = () => {
    if (hasFailed && !isLoading) {
      return (
        <EmptyState title="This list didn't load" description="Something went wrong on the way. Try again in a moment.">
          <Button variant="outline" onClick={retry}>Try again</Button>
        </EmptyState>
      );
    }

    if (isPastEnd && isShowingCurrentPage) {
      return (
        <EmptyState
          illustration="empty-list"
          title={`There's no page ${currentPage}`}
          description={`This list has ${plural(totalItems, itemName ?? "item")} on ${plural(totalPages, "page")}.`}
        >
          <Button variant="outline" onClick={() => handlePageChange(1)}>Go to page 1</Button>
        </EmptyState>
      );
    }

    if (items.length === 0 && isShowingCurrentPage) {
      return emptyState ?? (noItemsMessage && <EmptyState title={noItemsMessage} />);
    }

    return (
      <SkeletonLoader skeleton={<Skeleton className="w-full h-[100px]"/>} isLoading={!isShowingCurrentPage}>
        <Table aria-label={tableLabel}>
          {tableHeaderWidths && (
            <colgroup>
              {tableHeaderWidths.map((w, i) => <col key={i} style={{ width: w }} />)}
            </colgroup>
          )}
          {tableFooter && <TableCaption>{tableFooter}</TableCaption>}
          <TableHeader>
            <TableRow>
              {tableHeaders.map((header, i) => <TableHead key={i} className={tableHeaderClassNames?.[i]}>{header}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item, index) => tableRow(item, index))}
          </TableBody>
        </Table>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pl-1">
          <p className="whitespace-nowrap text-small text-fg-tertiary">
            {itemCount}
          </p>
          {totalPages > 1 &&
            <Pagination className="mx-0 w-auto">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    href="#"
                    aria-disabled={isFirstPage}
                    tabIndex={isFirstPage ? -1 : undefined}
                    className={isFirstPage ? "pointer-events-none opacity-50" : undefined}
                    onClick={(e) => handlePageChange(Math.max(currentPage - 1, 1), e)}
                  />
                </PaginationItem>
                <RenderPaginationItems
                  currentPage={currentPage}
                  totalPages={totalPages}
                  handlePageChange={handlePageChange}
                />
                <PaginationItem>
                  <PaginationNext
                    href="#"
                    aria-disabled={isLastPage}
                    tabIndex={isLastPage ? -1 : undefined}
                    className={isLastPage ? "pointer-events-none opacity-50" : undefined}
                    onClick={(e) => handlePageChange(Math.min(currentPage + 1, totalPages), e)}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          }
        </div>
      </SkeletonLoader>
    )
  };

  return (
    <div ref={listRef} tabIndex={-1} aria-busy={isLoading} className="outline-none">
      {content()}
    </div>
  );
}
