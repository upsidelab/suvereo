import { Alert } from "@/components/ui/alert.tsx";
import { Button } from "@/components/ui/button.tsx";

export interface LoadFailedProps {
  message: string;
  onRetry: () => void;
}

export function LoadFailed({ message, onRetry }: LoadFailedProps) {
  return (
    <Alert status="danger" className="flex items-center justify-between gap-3">
      {message}
      <Button type="button" variant="outline" size="sm" onClick={onRetry}>Try again</Button>
    </Alert>
  );
}
