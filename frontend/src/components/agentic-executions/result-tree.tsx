import { useState } from "react";
import { PlayIcon } from "lucide-react";
import { plural } from "@/lib/text.ts";
import { cn } from "@/lib/utils.ts";
import { CODE_TEXT } from "./code-text.ts";
import { Branch, isBranch, sizeOf } from "./json.ts";

const PAGE_SIZE = 50;
const MAX_OPEN_AT_FIRST = 20;
const PREVIEW_LENGTH = 80;

/** The first texts of an object, to tell the folded items of a list apart. */
function previewOf(value: Record<string, unknown>): string {
  const texts = Object.values(value).filter((part): part is string => typeof part === "string" && part.trim() !== "");
  const shorten = (text: string) => (text.length > PREVIEW_LENGTH ? `${text.slice(0, PREVIEW_LENGTH).trimEnd()}…` : text);
  return texts.slice(0, 2).map((text) => `"${shorten(text)}"`).join(" · ") || plural(sizeOf(value), "field");
}

function Leaf({ name, value }: { name: string; value: unknown }) {
  return (
    <li className="whitespace-pre-wrap pl-5">
      {name}: <span className="text-fg-primary">{typeof value === "string" ? `"${value}"` : JSON.stringify(value)}</span>
    </li>
  );
}

function FoldableNode({ name, value, isOpenAtFirst }: { name: string; value: Branch; isOpenAtFirst: boolean }) {
  const [isOpen, setIsOpen] = useState(isOpenAtFirst);
  const summary = Array.isArray(value) ? plural(value.length, "item") : !isOpen && previewOf(value);

  return (
    <li>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="flex max-w-full items-start rounded-xs pr-1 text-left transition-colors duration-fast hover:text-fg-primary focus-ring"
      >
        <span className="flex h-6 w-5 shrink-0 items-center">
          <PlayIcon
            aria-hidden="true"
            className={cn("size-1.5 fill-current transition-transform duration-fast", isOpen && "rotate-90")}
          />
        </span>
        <span className="min-w-0">{summary ? `${name}: ${summary}` : name}</span>
      </button>
      {isOpen && <Nodes value={value} opensFirst={isOpenAtFirst} />}
    </li>
  );
}

interface NodesProps {
  value: Branch;
  isRoot?: boolean;
  opensFirst?: boolean;
}

function Nodes({ value, isRoot = false, opensFirst = false }: NodesProps) {
  const [shown, setShown] = useState(PAGE_SIZE);
  const size = sizeOf(value);
  const entries: [string, unknown][] = Array.isArray(value)
    ? value.slice(0, shown).map((item, index) => [String(index), item])
    : Object.entries(value).slice(0, shown);

  const isOpenAtFirst = (part: Branch, index: number) =>
    isRoot ? sizeOf(part) <= MAX_OPEN_AT_FIRST : opensFirst && Array.isArray(value) && index === 0;

  return (
    <ul className={cn(!isRoot && "pl-5")}>
      {entries.map(([name, part], index) =>
        isBranch(part)
          ? <FoldableNode key={name} name={name} value={part} isOpenAtFirst={isOpenAtFirst(part, index)} />
          : <Leaf key={name} name={name} value={part} />)}
      {size > shown && (
        <li className="pl-5">
          <button
            type="button"
            onClick={() => setShown(shown + PAGE_SIZE)}
            className="rounded-xs text-fg-link underline-offset-4 hover:underline focus-ring"
          >
            Show {Math.min(PAGE_SIZE, size - shown)} more of {size}
          </button>
        </li>
      )}
    </ul>
  );
}

/** Draws only the open parts, and long lists a page at a time, so a large value stays quick. */
export function ResultTree({ value }: { value: Branch }) {
  return (
    <div className={cn(CODE_TEXT, "leading-6 text-fg-secondary")}>
      <Nodes value={value} isRoot />
    </div>
  );
}
