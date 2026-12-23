import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { RefreshCwIcon } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar.tsx";
import { Button } from "@/components/ui/button.tsx";
import { AuthHeading } from "@/components/util/auth-layout.tsx";
import { Illustration } from "@/components/util/illustration.tsx";
import { initialsFrom, isEmail } from "@/lib/people.ts";
import { NO_DATA_SETS_PATH } from "@/lib/root-route.ts";
import { loadStartPage, StartPage } from "@/lib/start-page.ts";
import { useReturnFocus } from "@/lib/use-return-focus.ts";
import { cn } from "@/lib/utils.ts";

function SupportContact({ contact }: { contact: string }) {
  const initials = isEmail(contact) ? initialsFrom(contact.split("@")[0]) : initialsFrom(...contact.split(/\s+/));

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-caption font-medium text-fg-tertiary">Who to ask</h2>
      <div className="flex items-center gap-3">
        <Avatar aria-hidden="true">
          <AvatarFallback>{initials ?? "?"}</AvatarFallback>
        </Avatar>
        {isEmail(contact) ? (
          <a
            href={`mailto:${contact}`}
            className="-my-2 min-w-0 break-words rounded-badge py-2 text-small text-fg-link underline-offset-4 hover:underline focus-ring"
          >
            {contact}
          </a>
        ) : (
          <span className="min-w-0 break-words text-small font-medium text-fg-primary">{contact}</span>
        )}
      </div>
    </div>
  );
}

function useCheckAgain(loaded: StartPage) {
  const navigate = useNavigate();
  const [startPage, setStartPage] = useState(loaded);
  const [state, setState] = useState<"idle" | "checking" | "failed">("idle");

  const checkAgain = async () => {
    setState("checking");
    try {
      const latest = await loadStartPage();
      if (latest.home !== NO_DATA_SETS_PATH) {
        navigate(latest.home, { replace: true });
        return;
      }
      setStartPage(latest);
      setState("idle");
      toast.info("Still no access", {
        description: latest.isMember
          ? "Nothing in your workspace is open to you yet."
          : "No one has added you to a workspace yet.",
      });
    } catch (error) {
      console.error("Failed to check for access:", error);
      setState("failed");
    }
  };

  return { startPage, checkAgain, isChecking: state === "checking", hasFailed: state === "failed" };
}

export interface NoAccessProps {
  startPage: StartPage;
}

export function NoAccess({ startPage: loaded }: NoAccessProps) {
  const { startPage, checkAgain, isChecking, hasFailed } = useCheckAgain(loaded);
  const { account: { supportContact }, isMember } = startPage;
  const checkRef = useReturnFocus(isChecking);

  return (
    <>
      <Illustration scene="no-access" className="size-28" />
      <AuthHeading title="No access yet">
        <p>
          {isMember
            ? "You're in a workspace, but nothing in it is open to you yet. Ask for access and say what you need to do there."
            : "You're signed in, but no one has added you to a workspace yet. Ask for access and say which workspace you need."}
        </p>
      </AuthHeading>
      {supportContact && <SupportContact contact={supportContact} />}
      <div className="flex flex-col gap-2">
        <Button ref={checkRef} onClick={checkAgain} disabled={isChecking}>
          <RefreshCwIcon className={cn(isChecking && "animate-spin")} />
          Check again
        </Button>
        {hasFailed && (
          <p role="alert" className="text-small text-status-danger-text">Checking didn't work. Try again in a moment.</p>
        )}
      </div>
    </>
  );
}
