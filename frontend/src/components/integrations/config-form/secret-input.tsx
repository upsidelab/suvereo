import { ComponentProps, forwardRef, useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { cn } from "@/lib/utils.ts";

export interface SecretInputProps extends Omit<ComponentProps<"input">, "type"> {
  label: string;
}

export const SecretInput = forwardRef<HTMLInputElement, SecretInputProps>(({ label, className, ...props }, ref) => {
  const [isShown, setIsShown] = useState(false);
  const Icon = isShown ? EyeOff : Eye;

  return (
    <div className="relative">
      <Lock aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-icon" />
      <Input
        ref={ref}
        type={isShown ? "text" : "password"}
        // Keeps the browser from filling in the password of the account.
        autoComplete="new-password"
        className={cn("pl-9 pr-11", className)}
        {...props}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="absolute right-0.5 top-0.5"
        aria-label={`${isShown ? "Hide" : "Show"} ${label}`}
        onClick={() => setIsShown(!isShown)}
      >
        <Icon aria-hidden="true" />
      </Button>
    </div>
  );
});
SecretInput.displayName = "SecretInput";
