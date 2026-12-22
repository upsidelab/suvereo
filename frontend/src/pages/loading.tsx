import { Logo } from "@/components/util/logo.tsx";
import { Spinner } from "@/components/util/spinner.tsx";

export function LoadingPage() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="flex h-screen animate-in flex-col items-center justify-center gap-6 bg-surface-canvas text-icon fade-in-0 fill-mode-both delay-500"
    >
      <Logo className="h-8" />
      <Spinner />
    </div>
  );
}
