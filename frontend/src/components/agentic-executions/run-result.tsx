import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import { CopyButton } from "@/components/util/copy-button.tsx";
import { PageSection } from "@/components/util/page-section.tsx";
import { cn } from "@/lib/utils.ts";
import { CODE_TEXT } from "./code-text.ts";
import { isBranch } from "./json.ts";
import { ResultTree } from "./result-tree.tsx";

function asText(result: unknown): string {
  return typeof result === "string" ? result : JSON.stringify(result, null, 2);
}

const LINES_IN_BLOCK = 100;

/** In blocks that the browser lays out only as they scroll into view: megabytes in one block would freeze the page. */
function ResultText({ result }: { result: unknown }) {
  const lines = asText(result).split("\n");
  const blocks = Array.from({ length: Math.ceil(lines.length / LINES_IN_BLOCK) }, (_, index) =>
    lines.slice(index * LINES_IN_BLOCK, (index + 1) * LINES_IN_BLOCK).join("\n"));
  return (
    <pre className={cn(CODE_TEXT, "min-w-0 flex-1 whitespace-pre-wrap text-fg-primary")}>
      {blocks.map((block, index) => (
        <div key={index} className="[contain-intrinsic-block-size:auto_2000px] [content-visibility:auto]">{block}</div>
      ))}
    </pre>
  );
}

/** Any JSON: a run type doesn't say what it returns. */
export function RunResult({ result }: { result: unknown }) {
  if (result === null || result === undefined) {
    return <PageSection title="Result" description="The run finished without a result.">{null}</PageSection>;
  }

  if (result === "") {
    return <PageSection title="Result" description="The agent's answer is empty.">{null}</PageSection>;
  }

  const copyButton = <CopyButton label="Copy result" getText={() => asText(result)} />;

  if (!isBranch(result)) {
    return (
      <PageSection title="Result" description="The agent's answer as it returned it.">
        <div className="flex items-start justify-between gap-3 rounded-control bg-surface-tray p-3.5">
          <ResultText result={result} />
          {copyButton}
        </div>
      </PageSection>
    );
  }

  return (
    <PageSection title="Result" description="The agent's answer as it returned it. Unfold any part; Raw shows the JSON.">
      <Tabs defaultValue="tree" className="rounded-control bg-surface-tray p-3.5">
        <div className="mb-2.5 flex items-center justify-between gap-3">
          <TabsList aria-label="How to show the result" className="gap-0 rounded-nav border border-line-control p-px">
            {[["tree", "Tree"], ["raw", "Raw"]].map(([value, label]) => (
              <TabsTrigger
                key={value}
                value={value}
                className="h-6 rounded-badge text-caption data-[state=active]:bg-surface-panel data-[state=active]:shadow-lift"
              >
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
          {copyButton}
        </div>
        <TabsContent value="tree" className="rounded-nav focus-visible:outline-offset-4"><ResultTree value={result} /></TabsContent>
        <TabsContent value="raw" className="max-h-[32rem] overflow-y-auto rounded-nav focus-visible:outline-offset-4"><ResultText result={result} /></TabsContent>
      </Tabs>
    </PageSection>
  );
}
