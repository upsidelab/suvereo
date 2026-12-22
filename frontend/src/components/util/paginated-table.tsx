import { MouseEvent, ReactNode, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { EmptyState } from "@/components/util/empty-state.tsx";
import { PaginatedResult } from "@/lib/types.ts";
import { isPastLastPage } from "@/lib/api-error.ts";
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
  loadItems: (page: number) => Promise<PaginatedResult<T> | undefined>;
  itemsReloadDependencies?: unknown;
  noItemsMessage: string;
  tableFooter?: string;
  tableHeaders: string[];
  tableHeaderWidths?: string[];
  tableRow: (item: T, index: number) => ReactNode;
  pageParamName?: string;
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

export function PaginatedTable<T>({
                                    loadItems,
                                    itemsReloadDependencies,
                                    noItemsMessage,
                                    tableHeaders,
                                    tableHeaderWidths,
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
  const pageWithItems = useRef<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    let isCurrent = true;
    const loadData = async () => {
      setIsLoading(true);
      setHasFailed(false);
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
    };
  }, [currentPage, loadItems, itemsReloadDependencies, attempt]);

  const retry = () => {
    keepFocusInList();
    setAttempt(attempt + 1);
  };

  const totalPages = Math.ceil(totalItems / PAGE_SIZE);
  const firstItem = (currentPage - 1) * PAGE_SIZE + 1;
  const lastItem = Math.min(currentPage * PAGE_SIZE, totalItems);
  const isFirstPage = currentPage === 1;
  const isLastPage = currentPage >= totalPages;
  const isShowingCurrentPage = !isLoading && loadedPage === currentPage;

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
          description={`This list has ${plural(totalItems, "item")} on ${plural(totalPages, "page")}.`}
        >
          <Button variant="outline" onClick={() => handlePageChange(1)}>Go to page 1</Button>
        </EmptyState>
      );
    }

    if (items.length === 0 && isShowingCurrentPage) {
      return <EmptyState title={noItemsMessage} />;
    }

    return (
      <SkeletonLoader skeleton={<Skeleton className="w-full h-[100px]"/>} isLoading={!isShowingCurrentPage}>
        <Table>
          {tableHeaderWidths && (
            <colgroup>
              {tableHeaderWidths.map((w, i) => <col key={i} style={{ width: w }} />)}
            </colgroup>
          )}
          {tableFooter && <TableCaption>{tableFooter}</TableCaption>}
          <TableHeader>
            <TableRow>
              {tableHeaders.map((header, i) => <TableHead key={i}>{header}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item, index) => tableRow(item, index))}
          </TableBody>
        </Table>
        <div className="mt-4 flex items-center justify-between gap-4 pl-1">
          <p className="text-small text-fg-tertiary">
            {firstItem === lastItem ? firstItem : `${firstItem}–${lastItem}`} of {totalItems}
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
