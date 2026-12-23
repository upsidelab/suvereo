import { Button } from "@/components/ui/button.tsx";

export function ConnectionLost({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-4 rounded-card bg-status-danger-surface px-4 py-3 text-small text-fg-primary">
      The connection was lost, so the answer isn't here yet.
      <Button variant="outline" size="sm" onClick={onRetry}>Try again</Button>
    </div>
  );
}
