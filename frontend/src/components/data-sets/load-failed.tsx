import { Alert } from "@/components/ui/alert.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Spinner } from "@/components/util/spinner.tsx";
import { useReturnFocus } from "@/lib/use-return-focus.ts";

export interface LoadFailedProps {
  message: string;
  onRetry: () => void;
  isRetrying?: boolean;
}

export function LoadFailed({ message, onRetry, isRetrying = false }: LoadFailedProps) {
  const retryRef = useReturnFocus(isRetrying);
  return (
    <Alert status="danger" className="flex items-center justify-between gap-3">
      {message}
      <Button ref={retryRef} type="button" variant="outline" size="sm" disabled={isRetrying} onClick={onRetry}>
        {isRetrying && <Spinner />}Try again
      </Button>
    </Alert>
  );
}
